import prisma from "@/lib/prisma";
import { resolveTrueFalseAnswer } from "@learnaxia/shared";

async function buildMultiModuleStudyPayload(userId: string, items: any[]) {
    if (!items.length) return null;

    const now = new Date();
    const distinctModuleIds = Array.from(new Set(items.map((item) => item.moduleId)));

    // Create one LearningSession per distinct moduleId so ProgressService validates every item authentically
    const createdSessions = await Promise.all(
        distinctModuleIds.map((moduleId) =>
            prisma.learningSession.create({
                data: {
                    userId,
                    moduleId,
                    startedAt: now,
                },
                select: {
                    id: true,
                    moduleId: true,
                },
            })
        )
    );

    const sessionMap: Record<string, string> = {};
    for (const s of createdSessions) {
        sessionMap[s.moduleId] = s.id;
    }

    const primarySessionId = sessionMap[items[0].moduleId] || createdSessions[0].id;

    const formattedItems = items.map((item) => {
        const content = { ...(item.content as Record<string, any>) };
        let type: string = item.type;

        if (type === "MULTIPLE_CHOICE") type = "MC";
        if (type === "GAP_FILL") type = "GAP";

        if (type === "TRUE_FALSE") {
            const tfText = content.statement || content.Statement || content.question || content.Question || content.text || "";
            const tfBool = resolveTrueFalseAnswer(content);
            content.statement = tfText;
            content.question = tfText;
            content.isTrue = tfBool;
            content.answer = tfBool ? "True" : "False";
        } else if (type === "FLASHCARD") {
            if (!content.question && content.front) content.question = content.front;
            if (!content.front && content.question) content.front = content.question;
            if (!content.answer && content.back) content.answer = content.back;
            if (!content.back && content.answer) content.back = content.answer;
        }

        return {
            id: item.id,
            type,
            moduleId: item.moduleId,
            sessionId: sessionMap[item.moduleId] || primarySessionId,
            content,
        };
    });

    return {
        sessionId: primarySessionId,
        sessionMap,
        items: formattedItems,
        resumedFromIndex: 0,
    };
}

export async function startDailyStudySession(userId: string) {
    const now = new Date();

    const dueProgressRecords = await prisma.sM2Progress.findMany({
        where: {
            userId,
            nextReviewAt: { lte: now },
            isRetired: false,
            item: {
                module: {
                    status: { not: "ARCHIVED" },
                    OR: [{ ownerId: userId }, { visibility: "PUBLIC" }],
                },
            },
        },
        include: {
            item: true,
        },
        orderBy: {
            nextReviewAt: "asc",
        },
        take: 100,
    });

    if (dueProgressRecords.length === 0) {
        return null;
    }

    return buildMultiModuleStudyPayload(userId, dueProgressRecords.map((p) => p.item));
}

export async function startCollectionStudySession(userId: string, collectionId: string) {
    const [collection, contentAccess] = await Promise.all([
        prisma.collection.findUnique({
            where: { id: collectionId },
            include: {
                items: {
                    orderBy: { order: "asc" },
                    include: {
                        module: {
                            include: {
                                items: {
                                    orderBy: { order: "asc" },
                                },
                            },
                        },
                    },
                },
            },
        }),
        prisma.userContentAccess.findUnique({
            where: { userId_resourceId: { userId, resourceId: collectionId } },
            select: { userId: true },
        }),
    ]);

    if (!collection) {
        throw new Error("NOT_FOUND: Collection not found");
    }

    if (collection.visibility === "PRIVATE" && collection.ownerId !== userId && !contentAccess) {
        throw new Error("FORBIDDEN: Unauthorized access to private collection");
    }

    const accessibleItems = collection.items
        .map((ci) => ci.module)
        .filter((mod) => mod && mod.status !== "ARCHIVED" && (mod.visibility === "PUBLIC" || mod.ownerId === userId))
        .flatMap((mod) => mod.items || []);

    if (accessibleItems.length === 0) {
        return null;
    }

    const payload = await buildMultiModuleStudyPayload(userId, accessibleItems.slice(0, 200));
    if (!payload) return null;

    return {
        ...payload,
        collectionId: collection.id,
        collectionTitle: collection.title,
    };
}
