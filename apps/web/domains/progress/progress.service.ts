import prisma from "@/lib/prisma";
import { calculateSM2, SM2Input, SM2_CONFIG } from "@/lib/sm2";
import { ItemType } from "@/lib/types";
import { logCardResult, logContentAdoption, isSm2OnTime } from "@/lib/scoring/session-logger";

export class ProgressService {

    /**
     * Records a study result for a single item.
     * Handles:
     * 1. Log creation (ItemSession)
     * 2. Progress update (ItemProgress)
     * 3. SM-2 calculation & update (SM2Progress) - if Flashcard
     */
    static async recordItemResult(
        userId: string,
        sessionId: string,
        itemId: string,
        data: {
            quality: number; // 0-5
            durationMs: number;
        }
    ) {
        const txResult = await prisma.$transaction(async (tx) => {
            // 1. Validate Session & Ownership
            const session = await tx.learningSession.findUnique({
                where: { id: sessionId }
            });
            if (!session) throw new Error("Session not found");
            if (session.userId !== userId) throw new Error("Unauthorized Session Access");

            // 2. Fetch Item & Verify Module Consistency
            const item = await tx.item.findUnique({ where: { id: itemId } });
            if (!item) throw new Error("Item not found");
            if (item.moduleId !== session.moduleId) throw new Error("Item does not belong to this session");

            const prevProgress = await tx.itemProgress.findUnique({
                where: { userId_itemId: { userId, itemId } }
            });

            const prevSM2 = await tx.sM2Progress.findUnique({
                where: { userId_itemId: { userId, itemId } }
            });

            // 2. Log Session (Analytics)
            await tx.itemSession.create({
                data: {
                    sessionId,
                    userId,
                    itemId,
                    result: data.quality >= 3 ? 'CORRECT' : 'WRONG',
                    durationMs: data.durationMs,
                }
            });

            // 3. Update General Progress & Dynamic Strength Score
            const isCorrect = data.quality >= 3;
            const prevStrength = prevProgress?.strengthScore ?? 0;
            const qualityFactor = Math.max(0.08, (data.quality / 5) * 0.22);
            const nextStrength = Number(
                Math.max(
                    0,
                    Math.min(
                        1,
                        isCorrect
                            ? prevStrength + qualityFactor * (1 - prevStrength)
                            : prevStrength * 0.55
                    )
                ).toFixed(4)
            );

            await tx.itemProgress.upsert({
                where: { userId_itemId: { userId, itemId } },
                create: {
                    userId,
                    itemId,
                    contentHash: item.contentHash,
                    correctCount: isCorrect ? 1 : 0,
                    wrongCount: isCorrect ? 0 : 1,
                    lastResult: isCorrect ? 'CORRECT' : 'WRONG',
                    strengthScore: isCorrect ? Math.max(0.15, qualityFactor) : 0,
                    lastReviewedAt: new Date()
                },
                update: {
                    correctCount: { increment: isCorrect ? 1 : 0 },
                    wrongCount: { increment: isCorrect ? 0 : 1 },
                    lastResult: isCorrect ? 'CORRECT' : 'WRONG',
                    contentHash: item.contentHash,
                    strengthScore: nextStrength,
                    lastReviewedAt: new Date(),
                }
            });

            // 4. SM-2 Calculation (All card types now get SM-2)
            const sm2Input: SM2Input = {
                quality: data.quality,
                lastInterval: prevSM2?.interval ?? SM2_CONFIG.initialInterval,
                lastEase: prevSM2?.easeFactor ?? SM2_CONFIG.initialEase,
                repetition: prevSM2?.repetition ?? 0
            };

            const output = item.type === 'FLASHCARD' || item.type === 'MC' || item.type === 'GAP' || item.type === 'TRUE_FALSE'
                ? calculateSM2(sm2Input)
                : null;

            if (output) {
                await tx.sM2Progress.upsert({
                    where: { userId_itemId: { userId, itemId } },
                    create: {
                        userId,
                        itemId,
                        interval: output.nextInterval,
                        easeFactor: output.nextEase,
                        repetition: output.repetition,
                        nextReviewAt: output.nextReviewDate,
                        isRetired: output.isRetired
                    },
                    update: {
                        interval: output.nextInterval,
                        easeFactor: output.nextEase,
                        repetition: output.repetition,
                        nextReviewAt: output.nextReviewDate,
                        isRetired: output.isRetired
                    }
                });
            }

            const { wasDue, wasOnTime, wasEarly } = isSm2OnTime(prevSM2?.nextReviewAt);

            const moduleOwner = await tx.module.findUnique({
                where: { id: item.moduleId },
                select: { ownerId: true },
            });

            return {
                output,
                telemetry: {
                    moduleId: item.moduleId,
                    ownerId: moduleOwner?.ownerId,
                    isCorrect,
                    wasDue,
                    wasOnTime,
                    wasEarly,
                },
            };
        });

        // 5. Commit sonrası awaited scoring telemetrisi (rollback durumunda orphan kayıt oluşmaz)
        await Promise.allSettled([
            logCardResult({
                userId,
                learningSessionId: sessionId,
                moduleId: txResult.telemetry.moduleId,
                source: 'study',
                itemId,
                isCorrect: txResult.telemetry.isCorrect,
                durationMs: data.durationMs,
                sm2WasDue: txResult.telemetry.wasDue,
                sm2WasOnTime: txResult.telemetry.wasOnTime,
                sm2WasEarly: txResult.telemetry.wasEarly,
            }),
            txResult.telemetry.ownerId && txResult.telemetry.ownerId !== userId
                ? logContentAdoption(userId, txResult.telemetry.moduleId, txResult.telemetry.ownerId, txResult.telemetry.isCorrect)
                : Promise.resolve(),
        ]);

        return txResult.output;
    }
}
