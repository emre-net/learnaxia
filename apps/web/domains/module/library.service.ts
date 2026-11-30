
import prisma from "@/lib/prisma";

export class LibraryService {
    /**
     * Retrieves all modules in the user's library.
     */
    static async getUserLibrary(userId: string, limit = 12, offset = 0, filters?: { search?: string, type?: string, category?: string, role?: string }) {

        // 1. RESCUE logic - sync missing owned modules to library FIRST
        const existingLibraryModuleIds = (await prisma.userModuleLibrary.findMany({
            where: { userId },
            select: { moduleId: true }
        })).map(e => e.moduleId);

        const missingOwnedModules = await prisma.module.findMany({
            where: {
                ownerId: userId,
                status: { not: 'ARCHIVED' },
                id: { notIn: existingLibraryModuleIds }
            },
            select: { id: true, createdAt: true }
        });

        if (missingOwnedModules.length > 0) {
            await prisma.userModuleLibrary.createMany({
                data: missingOwnedModules.map(m => ({
                    userId,
                    moduleId: m.id,
                    role: 'OWNER',
                    lastInteractionAt: m.createdAt
                })),
                skipDuplicates: true
            });
        }

        // 2. Fetch paginated library entries (exclude archived modules)
        const moduleWhere = {
            status: { not: 'ARCHIVED' },
            ...(filters?.search && {
                OR: [
                    { title: { contains: filters.search, mode: 'insensitive' as any } },
                    { description: { contains: filters.search, mode: 'insensitive' as any } }
                ]
            }),
            ...(filters?.type && filters.type !== 'ALL' && { type: filters.type as any }),
            ...(filters?.category && filters.category !== 'ALL' && { category: filters.category }),
        };

        const total = await prisma.userModuleLibrary.count({
            where: {
                userId,
                ...(filters?.role && filters.role !== 'all' && { role: filters.role === 'created' ? 'OWNER' : 'SAVED' }),
                module: moduleWhere
            }
        });

        const libraryEntries = await prisma.userModuleLibrary.findMany({
            where: {
                userId,
                ...(filters?.role && filters.role !== 'all' && { role: filters.role === 'created' ? 'OWNER' : 'SAVED' }),
                module: moduleWhere
            },
            include: {
                module: {
                    include: {
                        owner: { select: { id: true, handle: true, image: true } },
                        sourceModule: {
                            select: {
                                id: true,
                                title: true,
                                owner: { select: { handle: true, image: true } }
                            }
                        },
                        _count: { select: { items: true, userLibrary: { where: { role: 'SAVED' } }, forks: true, sessions: true } }
                    }
                }
            },
            orderBy: { lastInteractionAt: 'desc' },
            skip: offset,
            take: limit
        });

        if (libraryEntries.length === 0) return { items: [], total };

        // 3. Compute solved progress
        const moduleIds = libraryEntries.map((e: { moduleId: string }) => e.moduleId);
        const correctItems = await prisma.itemProgress.findMany({
            where: {
                userId,
                lastResult: 'CORRECT',
                item: { moduleId: { in: moduleIds } }
            },
            select: { item: { select: { moduleId: true } } }
        });

        const solvedMap: Record<string, number> = {};
        correctItems.forEach((p: { item: { moduleId: string } }) => {
            const mid = p.item.moduleId;
            solvedMap[mid] = (solvedMap[mid] || 0) + 1;
        });

        const items = libraryEntries.map(entry => ({
            ...entry,
            solvedCount: solvedMap[entry.moduleId] || 0
        }));

        return { items, total };
    }

    /**
     * Retrieves public modules for Discovery.
     */
    static async getDiscoverModules(userId: string, search?: string) {
        return await prisma.module.findMany({
            where: {
                status: 'ACTIVE',
                visibility: 'PUBLIC' as any,
                NOT: { ownerId: userId },
                ...(search && {
                    OR: [
                        { title: { contains: search, mode: 'insensitive' } },
                        { description: { contains: search, mode: 'insensitive' } }
                    ]
                })
            },
            include: {
                owner: { select: { handle: true, image: true } },
                _count: { select: { items: true, userLibrary: { where: { role: 'SAVED' } }, forks: true, sessions: true } }
            },
            take: 20,
            orderBy: { createdAt: 'desc' }
        });
    }

    /**
     * Adds a module to the user's library.
     */
    static async addToLibrary(userId: string, moduleId: string) {
        const dbModule = await prisma.module.findUnique({
            where: { id: moduleId },
            select: { id: true, visibility: true, ownerId: true, status: true }
        });

        if (!dbModule || dbModule.status === 'ARCHIVED') {
            throw new Error("Module not found");
        }

        if ((dbModule as any).visibility !== 'PUBLIC' && dbModule.ownerId !== userId) {
            const access = await prisma.userContentAccess.findUnique({
                where: { userId_resourceId: { userId, resourceId: moduleId } }
            });
            if (!access) {
                throw new Error("Forbidden: Cannot save a private module");
            }
        }

        const existing = await prisma.userModuleLibrary.findUnique({
            where: { userId_moduleId: { userId, moduleId } }
        });

        if (existing) return existing;

        return await prisma.userModuleLibrary.create({
            data: {
                userId,
                moduleId,
                role: dbModule.ownerId === userId ? 'OWNER' : 'SAVED',
                lastInteractionAt: new Date()
            }
        });
    }

    /**
     * Removes a saved module from the user's library (never removes OWNER entry).
     */
    static async removeFromLibrary(userId: string, moduleId: string) {
        return await prisma.userModuleLibrary.deleteMany({
            where: {
                userId,
                moduleId,
                role: 'SAVED'
            }
        });
    }
}
