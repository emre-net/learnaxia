/**
 * Learnaxia — StudySession Logging Utility
 *
 * Her kart cevabında çağrılır.
 * StudySessionLog tablosunu upsert eder — session bazlı istatistik tutar.
 * Tüm modül tipleri (FLASHCARD, MC, GAP, TRUE_FALSE) eşit ele alınır.
 */

import prisma from "@/lib/prisma";

interface SessionLogData {
    userId: string;
    learningSessionId: string; // LearningSession.id (mevcut)
    moduleId: string;
    source: 'study' | 'journey' | 'quick_review' | 'daily_review';
    itemId: string;
    isCorrect: boolean;
    durationMs: number;
    // SM-2 verisi (ProgressService'den gelir)
    sm2WasDue: boolean;     // Bu kart bugün vadesi gelmişti
    sm2WasOnTime: boolean;  // Vadesi gelmişti ve zamanında yapıldı
    sm2WasEarly?: boolean;  // Next review'dan >1 gün önce erkenden yapıldı
}

function getUtcDayStart(date: Date = new Date()): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0));
}

/**
 * Bir kart cevabı loglanır.
 * StudySessionLog upsert (moduleId + source + UTC gün başına 1 kayıt):
 */
export async function logCardResult(data: SessionLogData): Promise<void> {
    try {
        const utcDayStart = getUtcDayStart();
        const deltaSec = Math.max(0, Math.round(data.durationMs / 1000));
        const deltaCorrect = data.isCorrect ? 1 : 0;
        const deltaDue = data.sm2WasDue ? 1 : 0;
        const deltaOnTime = data.sm2WasOnTime ? 1 : 0;
        const deltaEarly = data.sm2WasEarly ? 1 : 0;

        await prisma.$transaction(async (tx) => {
            const existing = await tx.studySessionLog.findFirst({
                where: {
                    userId: data.userId,
                    moduleId: data.moduleId,
                    source: data.source,
                    startedAt: {
                        gte: utcDayStart,
                    },
                },
                orderBy: { startedAt: 'desc' },
            });

            if (!existing) {
                await tx.studySessionLog.create({
                    data: {
                        userId: data.userId,
                        moduleId: data.moduleId,
                        source: data.source,
                        startedAt: new Date(),
                        durationSec: deltaSec,
                        cardsAttempted: 1,
                        cardsCorrect: deltaCorrect,
                        accuracyRate: deltaCorrect,
                        sm2DueCards: deltaDue,
                        sm2OnTimeCards: deltaOnTime,
                        sm2EarlyCards: deltaEarly,
                    },
                });
            } else {
                const newAttempted = existing.cardsAttempted + 1;
                const newCorrect = existing.cardsCorrect + deltaCorrect;
                await tx.studySessionLog.update({
                    where: { id: existing.id },
                    data: {
                        endedAt: new Date(),
                        durationSec: { increment: deltaSec },
                        cardsAttempted: { increment: 1 },
                        cardsCorrect: { increment: deltaCorrect },
                        accuracyRate: newCorrect / newAttempted,
                        sm2DueCards: { increment: deltaDue },
                        sm2OnTimeCards: { increment: deltaOnTime },
                        sm2EarlyCards: { increment: deltaEarly },
                    },
                });
            }
        });
    } catch (err) {
        // Loglama hatası çalışmayı durdurmamalı — sessiz fail
        console.error('[SessionLogger] logCardResult failed:', err);
    }
}

/**
 * SM-2 kart vadesi kontrolü
 * nextReviewAt ±1 gün içinde yapıldıysa "on-time", >1 gün önce ise "early" sayılır
 */
export function isSm2OnTime(nextReviewAt: Date | null | undefined): {
    wasDue: boolean;
    wasOnTime: boolean;
    wasEarly: boolean;
} {
    if (!nextReviewAt) return { wasDue: false, wasOnTime: false, wasEarly: false };

    const now = Date.now();
    const dueTime = nextReviewAt.getTime();
    const oneDayMs = 86_400_000;

    if (dueTime > now + oneDayMs) {
        return { wasDue: false, wasOnTime: false, wasEarly: true };
    }

    const wasDue = true;
    const wasOnTime = dueTime >= now - oneDayMs; // ±1 gün

    return { wasDue, wasOnTime, wasEarly: false };
}

/**
 * ContentAdoptionLog güncelle — başka biri bir modülü çalışıyor
 * Farming koruması: aynı kullanıcı owner'ın 3+ modülündeyse counted=false
 */
export async function logContentAdoption(
    studentId: string,
    moduleId: string,
    ownerId: string,
    isCorrect: boolean
): Promise<void> {
    if (studentId === ownerId) return; // Kendi içeriğini çalışma sayılmaz

    try {
        // Kaç farklı modülde bu öğrenci aktif?
        const existingAdoptions = await prisma.contentAdoptionLog.count({
            where: { ownerId, studentId, counted: true },
        });

        // 3'ten fazla modül varsa farming şüphesi
        const counted = existingAdoptions < 3;

        await prisma.$transaction(async (tx) => {
            const existing = await tx.contentAdoptionLog.findUnique({
                where: { moduleId_studentId: { moduleId, studentId } },
                select: { id: true, cardsStudied: true, studentAccuracy: true },
            });

            if (!existing) {
                await tx.contentAdoptionLog.create({
                    data: {
                        moduleId,
                        ownerId,
                        studentId,
                        cardsStudied: 1,
                        studentAccuracy: isCorrect ? 1 : 0,
                        counted,
                    },
                });
            } else {
                const nextCards = existing.cardsStudied + 1;
                const nextAccuracy =
                    (existing.studentAccuracy * existing.cardsStudied + (isCorrect ? 1 : 0)) / nextCards;

                await tx.contentAdoptionLog.update({
                    where: { id: existing.id },
                    data: {
                        cardsStudied: nextCards,
                        lastStudyAt: new Date(),
                        studentAccuracy: Number(nextAccuracy.toFixed(4)),
                        counted,
                    },
                });
            }
        });
    } catch (err) {
        console.error('[SessionLogger] logContentAdoption failed:', err);
    }
}
