
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { createHash } from 'crypto';
import { ForkService } from "./fork.service";
import { LibraryService } from "./library.service";
import { assertPublicCategoryValid } from "@/lib/validation/visibility";

/**
 * Computes a deterministic content hash for an item.
 */
function computeContentHash(content: unknown): string {
    const normalized = JSON.stringify(content, Object.keys(content as object).sort());
    return createHash('sha256').update(normalized).digest('hex').slice(0, 16);
}

// Types
export type CreateModuleDto = {
    title: string;
    description?: string;
    type: 'FLASHCARD' | 'MC' | 'GAP' | 'TRUE_FALSE';
    visibility?: 'PUBLIC' | 'PRIVATE';
    isForkable?: boolean;
    status?: 'DRAFT' | 'ACTIVE';
    items?: any[];
    category?: string;
    subCategory?: string;
};

export class ModuleService {
    /**
     * Creates a new module with transactional integrity.
     */
    static async create(userId: string, dto: CreateModuleDto) {
        return await prisma.$transaction(async (tx) => {
            const createdModule = await tx.module.create({
                data: {
                    title: dto.title,
                    description: dto.description,
                    type: dto.type,
                    visibility: dto.visibility ?? 'PRIVATE',
                    isForkable: dto.isForkable ?? true,
                    status: dto.status ?? 'DRAFT',
                    ownerId: userId,
                    creatorId: userId,
                    category: dto.category ?? null,
                    subCategory: dto.subCategory ?? null,
                } as any,
            });

            if (dto.items && dto.items.length > 0) {
                const itemsData = dto.items.map((item, index) => {
                    const actualContent = item.content !== undefined ? item.content : item;
                    // Rule 4: All items inside a module strictly belong to its homogeneous type
                    const itemType = dto.type || 'FLASHCARD';
                    return {
                        moduleId: createdModule.id,
                        type: itemType,
                        content: actualContent as Prisma.InputJsonValue,
                        contentHash: computeContentHash(actualContent),
                        order: item.order !== undefined ? item.order : index,
                    };
                });
                await tx.item.createMany({ data: itemsData });
            }

            await tx.userModuleLibrary.create({
                data: {
                    userId: userId,
                    moduleId: createdModule.id,
                    role: 'OWNER',
                    lastInteractionAt: new Date(),
                },
            });

            await tx.userContentAccess.create({
                data: {
                    userId: userId,
                    resourceId: createdModule.id,
                    resourceType: 'MODULE',
                    accessLevel: 'OWNER',
                },
            });

            return createdModule;
        });
    }

    /**
     * Delegates to LibraryService.
     */
    static async getUserLibrary(userId: string, limit = 12, offset = 0, filters?: { search?: string, type?: string, category?: string, role?: string }) {
        return LibraryService.getUserLibrary(userId, limit, offset, filters);
    }

    /**
     * Delegates to LibraryService.
     */
    static async getDiscoverModules(userId: string, search?: string) {
        return LibraryService.getDiscoverModules(userId, search);
    }

    /**
     * Gets a single module detail with library status.
     */
    static async getById(userId: string, moduleId: string) {
        const dbModule = await prisma.module.findUnique({
            where: { id: moduleId },
            include: {
                items: { orderBy: { order: 'asc' } },
                owner: { select: { handle: true, image: true, id: true } },
                sourceModule: {
                    select: {
                        id: true,
                        title: true,
                        owner: { select: { handle: true } }
                    }
                },
                _count: {
                    select: { userLibrary: { where: { userId: userId } } }
                }
            }
        });

        if (!dbModule || (dbModule.status === 'ARCHIVED' && dbModule.ownerId !== userId)) {
            throw new Error("Module not found");
        }

        const isInLibrary = dbModule._count.userLibrary > 0;
        const visibility = (dbModule as any).visibility;

        if (visibility === 'PUBLIC' || dbModule.ownerId === userId) {
            return { ...dbModule, isInLibrary };
        }

        const contentAccess = await prisma.userContentAccess.findUnique({
            where: { userId_resourceId: { userId, resourceId: moduleId } }
        });
        if (contentAccess) {
            return { ...dbModule, isInLibrary };
        }

        throw new Error("Unauthorized Access");
    }

    /**
     * Updates module metadata and synchronizes items.
     */
    static async update(userId: string, moduleId: string, dto: Partial<CreateModuleDto>) {
        const access = await prisma.userContentAccess.findUnique({
            where: { userId_resourceId: { userId, resourceId: moduleId } }
        });

        if (!access || access.accessLevel !== 'OWNER') {
            throw new Error("Unauthorized Update Access");
        }

        return await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
            const existingModule = await tx.module.findUnique({
                where: { id: moduleId },
                select: {
                    id: true,
                    type: true,
                    status: true,
                    visibility: true,
                    category: true,
                    subCategory: true,
                    _count: { select: { items: true } }
                }
            });
            if (!existingModule || existingModule.status === 'ARCHIVED') {
                throw new Error("Module not found");
            }

            const resolvedVisibility = (dto as any).visibility ?? existingModule.visibility;
            const resolvedCategory = dto.category !== undefined ? dto.category : existingModule.category;
            const resolvedSubCategory = dto.subCategory !== undefined ? dto.subCategory : existingModule.subCategory;
            assertPublicCategoryValid(resolvedVisibility, resolvedCategory, resolvedSubCategory);

            const resolvedType = dto.type ?? existingModule.type;
            if (dto.type && dto.type !== existingModule.type && !dto.items && existingModule._count.items > 0) {
                throw new Error("BadRequest: Cannot change module type without replacing items");
            }

            await tx.module.update({
                where: { id: moduleId },
                data: {
                    title: dto.title,
                    description: dto.description,
                    type: resolvedType,
                    isForkable: dto.isForkable,
                    visibility: (dto as any).visibility as any,
                    status: dto.status,
                    category: dto.category,
                    subCategory: dto.subCategory,
                }
            });

            if (dto.items) {
                const items = dto.items;
                const existingItems = await tx.item.findMany({
                    where: { moduleId },
                    select: { id: true }
                });
                const existingItemIds = new Set(existingItems.map((i: any) => i.id));
                const incomingItemIds = new Set(items.filter((i: any) => i.id && existingItemIds.has(i.id)).map((i: any) => i.id));
                const itemsToCreate = items.filter((i: any) => !i.id || !existingItemIds.has(i.id));

                const itemsToDelete = existingItems.filter((i: any) => !incomingItemIds.has(i.id)).map((i: any) => i.id);
                if (itemsToDelete.length > 0) {
                    await tx.item.deleteMany({ where: { id: { in: itemsToDelete } } });
                }

                for (const item of items) {
                    if (item.id && existingItemIds.has(item.id)) {
                        const actualContent = item.content !== undefined ? item.content : item;
                        await tx.item.updateMany({
                            where: { id: item.id, moduleId },
                            data: {
                                content: actualContent as Prisma.InputJsonValue,
                                contentHash: computeContentHash(actualContent),
                                order: item.order,
                                type: resolvedType
                            }
                        });
                    }
                }

                if (itemsToCreate.length > 0) {
                    await tx.item.createMany({
                        data: itemsToCreate.map((item: any, index: number) => {
                            const actualContent = item.content !== undefined ? item.content : item;
                            return {
                                moduleId: moduleId,
                                type: resolvedType,
                                content: actualContent as Prisma.InputJsonValue,
                                contentHash: computeContentHash(actualContent),
                                order: item.order !== undefined ? item.order : index
                            };
                        })
                    });
                }
            }

            return await tx.module.findUnique({
                where: { id: moduleId },
                include: { items: { orderBy: { order: 'asc' } } }
            });
        });
    }

    /**
     * Soft Delete / Archive module.
     */
    static async archive(userId: string, moduleId: string) {
        const access = await prisma.userContentAccess.findUnique({
            where: { userId_resourceId: { userId, resourceId: moduleId } }
        });

        if (!access || access.accessLevel !== 'OWNER') {
            throw new Error("Unauthorized Archive Access");
        }

        return await prisma.module.update({
            where: { id: moduleId },
            data: { status: 'ARCHIVED', archivedAt: new Date() } as any
        });
    }

    /**
     * Adds an item to a module.
     */
    static async addItem(userId: string, moduleId: string, itemData: any) {
        const access = await prisma.userContentAccess.findUnique({
            where: { userId_resourceId: { userId, resourceId: moduleId } }
        });

        if (!access || (access.accessLevel !== 'OWNER' && access.accessLevel !== 'EDITOR')) {
            throw new Error("Unauthorized Add Item Access");
        }

        const parentModule = await prisma.module.findUnique({
            where: { id: moduleId },
            select: { type: true }
        });
        if (!parentModule) throw new Error("Module not found");

        const lastItem = await prisma.item.findFirst({
            where: { moduleId },
            orderBy: { order: 'desc' }
        });
        const newOrder = (lastItem?.order ?? -1) + 1;

        const actualContent = itemData.content !== undefined ? itemData.content : itemData;
        return await prisma.item.create({
            data: {
                moduleId: moduleId,
                // Enforce Rule 4 homogeneous item type
                type: parentModule.type,
                content: actualContent as Prisma.InputJsonValue,
                contentHash: computeContentHash(actualContent),
                order: newOrder
            }
        });
    }

    static async addToLibrary(userId: string, moduleId: string) {
        return LibraryService.addToLibrary(userId, moduleId);
    }

    static async fork(userId: string, sourceModuleId: string) {
        return ForkService.fork(userId, sourceModuleId);
    }

    /**
     * Specialized update handler that supports Fork-on-Edit.
     */
    static async updateItem(userId: string, moduleId: string, itemId: string, itemData: any) {
        const originalItem = await prisma.item.findFirst({
            where: { id: itemId, moduleId }
        });
        if (!originalItem) throw new Error("Item not found in this module");

        const access = await prisma.userContentAccess.findUnique({
            where: { userId_resourceId: { userId, resourceId: moduleId } }
        });

        const actualContent = itemData.content !== undefined ? itemData.content : itemData;

        if (!access || access.accessLevel !== 'OWNER') {
            const dbModule = await prisma.module.findUnique({ where: { id: moduleId } });
            if (!dbModule || dbModule.status === 'ARCHIVED') throw new Error("Module not found");
            if ((dbModule as any).visibility !== 'PUBLIC' || !dbModule.isForkable) {
                throw new Error("Unauthorized or not forkable");
            }

            const newHash = computeContentHash(actualContent);

            if (originalItem.contentHash === newHash) return originalItem;

            const result = await ForkService.forkAndApplyUpdate(userId, moduleId, itemId, itemData);
            return { ...result.item, _meta: { forkedModuleId: result.module.id } };
        }

        return await prisma.item.update({
            where: { id: originalItem.id },
            data: {
                content: actualContent as Prisma.InputJsonValue,
                contentHash: computeContentHash(actualContent),
            }
        });
    }

    /**
     * Deletes an item, with Fork-on-Edit support.
     */
    static async deleteItem(userId: string, moduleId: string, itemId: string) {
        const originalItem = await prisma.item.findFirst({
            where: { id: itemId, moduleId }
        });
        if (!originalItem) throw new Error("Item not found in this module");

        const access = await prisma.userContentAccess.findUnique({
            where: { userId_resourceId: { userId, resourceId: moduleId } }
        });

        if (!access || access.accessLevel !== 'OWNER') {
            const dbModule = await prisma.module.findUnique({ where: { id: moduleId } });
            if (!dbModule || dbModule.status === 'ARCHIVED') throw new Error("Module not found");
            if ((dbModule as any).visibility !== 'PUBLIC' || !dbModule.isForkable) {
                throw new Error("Unauthorized or not forkable");
            }

            const newModule = await ForkService.fork(userId, moduleId);
            const newItem = await prisma.item.findFirst({
                where: { moduleId: newModule.id, sourceItemId: itemId }
            });

            if (newItem) await prisma.item.delete({ where: { id: newItem.id } });
            return { success: true, forkedModuleId: newModule.id };
        }

        return await prisma.item.delete({ where: { id: originalItem.id } });
    }
}
