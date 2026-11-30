import prisma from "@/lib/prisma";

export type CreateNoteDto = {
    moduleId?: string;
    itemId?: string;
    solvedQuestionId?: string;
    title?: string;
    content: string;
    visibility?: "PUBLIC" | "PRIVATE";
};

export type UpdateNoteDto = {
    title?: string;
    content?: string;
    visibility?: "PUBLIC" | "PRIVATE";
};

export class NoteService {
    /**
     * Create a new note. 
     * Verifies user access to the module if moduleId is provided.
     */
    static async create(userId: string, dto: CreateNoteDto) {
        const hasModuleAccess = async (moduleId: string) => {
            const dbModule = await prisma.module.findUnique({
                where: { id: moduleId },
                select: { visibility: true, ownerId: true, status: true }
            });

            if (!dbModule || dbModule.status === 'ARCHIVED') {
                throw new Error("Module not found");
            }

            if (dbModule.visibility !== "PUBLIC" && dbModule.ownerId !== userId) {
                const access = await prisma.userContentAccess.findFirst({
                    where: { userId, resourceId: moduleId }
                });
                if (!access) {
                    throw new Error("Access Denied: Cannot take notes on a private module you do not own.");
                }
            }
        };

        // If linked to a module, verify access
        if (dto.moduleId) {
            await hasModuleAccess(dto.moduleId);
        }

        // If linked to an item, verify item existence, module consistency, and access
        if (dto.itemId) {
            const item = await prisma.item.findUnique({
                where: { id: dto.itemId },
                select: { id: true, moduleId: true }
            });
            if (!item) {
                throw new Error("Item not found");
            }
            if (dto.moduleId && item.moduleId !== dto.moduleId) {
                throw new Error("Access Denied: Item does not belong to the specified module.");
            }
            if (!dto.moduleId) {
                await hasModuleAccess(item.moduleId);
            }
        }

        // If linked to a solved question, verify ownership
        if (dto.solvedQuestionId) {
            const solvedQuestion = await prisma.solvedQuestion.findUnique({
                where: { id: dto.solvedQuestionId },
                select: { id: true, userId: true }
            });
            if (!solvedQuestion) {
                throw new Error("Solved question not found");
            }
            if (solvedQuestion.userId !== userId) {
                throw new Error("Access Denied: Cannot take notes on another user's solved question.");
            }
        }

        return await prisma.note.create({
            data: {
                userId,
                moduleId: dto.moduleId,
                itemId: dto.itemId,
                solvedQuestionId: dto.solvedQuestionId,
                title: dto.title,
                content: dto.content,
                visibility: dto.visibility ?? "PRIVATE",
            }
        });
    }

    /**
     * Get all notes for a user, optionally filtered by module or item.
     */
    static async findAll(userId: string, filter?: { moduleId?: string; itemId?: string; solvedQuestionId?: string }, limit = 12, offset = 0) {
        const whereClause = {
            userId,
            ...(filter?.moduleId && { moduleId: filter.moduleId }),
            ...(filter?.itemId && { itemId: filter.itemId }),
            ...(filter?.solvedQuestionId && { solvedQuestionId: filter.solvedQuestionId }),
        };

        const total = await prisma.note.count({ where: whereClause });

        const notes = await prisma.note.findMany({
            where: whereClause,
            orderBy: { updatedAt: 'desc' },
            include: {
                module: {
                    select: { title: true }
                },
                item: {
                    select: { id: true, type: true }
                },
                solvedQuestion: {
                    select: { questionText: true }
                }
            },
            skip: offset,
            take: limit
        });

        return { items: notes, total };
    }

    /**
     * Get a single note by ID.
     */
    static async findOne(userId: string, noteId: string) {
        const note = await prisma.note.findUnique({
            where: { id: noteId },
            include: {
                module: { select: { title: true } },
                solvedQuestion: { select: { questionText: true } }
            }
        });

        if (!note || note.userId !== userId) {
            return null;
        }

        return note;
    }

    /**
     * Update a note.
     */
    static async update(userId: string, noteId: string, dto: UpdateNoteDto) {
        const note = await prisma.note.findUnique({ where: { id: noteId } });

        if (!note || note.userId !== userId) {
            throw new Error("Note not found or access denied");
        }

        return await prisma.note.update({
            where: { id: noteId },
            data: {
                ...(dto.title !== undefined && { title: dto.title }),
                ...(dto.content !== undefined && { content: dto.content }),
                ...(dto.visibility !== undefined && { visibility: dto.visibility }),
            }
        });
    }

    /**
     * Delete a note.
     */
    static async delete(userId: string, noteId: string) {
        const note = await prisma.note.findUnique({ where: { id: noteId } });

        if (!note || note.userId !== userId) {
            throw new Error("Note not found or access denied");
        }

        return await prisma.note.delete({
            where: { id: noteId }
        });
    }
}
