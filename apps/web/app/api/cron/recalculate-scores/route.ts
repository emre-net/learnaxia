import prisma from "@/lib/prisma";
import { saveAndRecalculate } from "@/lib/scoring/engine";
import { periodStart } from "@/lib/scoring/signals";
import { NextResponse } from "next/server";

/**
 * POST /api/cron/recalculate-scores
 * Gece 02:00 UTC'de çalışır (Vercel/Railway cron veya harici tetikleyici).
 * CRON_SECRET header ile korunur.
 *
 * Dün aktif olan tüm kullanıcıların skorunu yeniden hesaplar.
 * Batch: 50 kullanıcı aynı anda, rate limit aşımını önlemek için.
 */
async function handleRecalculate(req: Request) {
    // Güvenlik: x-cron-secret veya Bearer CRON_SECRET ile doğrulanır
    const cronSecret = process.env.CRON_SECRET;
    const headerSecret = req.headers.get('x-cron-secret');
    const authHeader = req.headers.get('authorization');
    const bearerSecret = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!cronSecret || (headerSecret !== cronSecret && bearerSecret !== cronSecret)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    try {
        const yesterday = new Date(Date.now() - 86_400_000);
        const yesterdayPeriod = periodStart(yesterday);
        const currentPeriod = periodStart();
        const targetPeriods =
            yesterdayPeriod.getTime() === currentPeriod.getTime()
                ? [currentPeriod]
                : [yesterdayPeriod, currentPeriod];

        // Dün aktif olan kullanıcılar (StudySessionLog veya LearningSession)
        const [sessionUsers, legacyUsers] = await Promise.all([
            prisma.studySessionLog.findMany({
                where: { startedAt: { gte: yesterday } },
                select: { userId: true },
                distinct: ['userId'],
            }),
            prisma.learningSession.findMany({
                where: { startedAt: { gte: yesterday } },
                select: { userId: true },
                distinct: ['userId'],
            }),
        ]);

        const userIds = [
            ...new Set([
                ...sessionUsers.map(s => s.userId),
                ...legacyUsers.map(s => s.userId),
            ]),
        ];

        console.info(`[Cron] Recalculating scores for ${userIds.length} users across ${targetPeriods.length} period(s)...`);

        // Batch: 50'şer kullanıcı
        const BATCH_SIZE = 50;
        let processed = 0;
        let failed = 0;

        for (const p of targetPeriods) {
            for (let i = 0; i < userIds.length; i += BATCH_SIZE) {
                const batch = userIds.slice(i, i + BATCH_SIZE);
                const results = await Promise.allSettled(
                    batch.map(userId => saveAndRecalculate(userId, p))
                );
                processed += results.filter(r => r.status === 'fulfilled').length;
                failed    += results.filter(r => r.status === 'rejected').length;

                // Batch'ler arası kısa bekleme (DB throttle koruması)
                if (i + BATCH_SIZE < userIds.length) {
                    await new Promise(r => setTimeout(r, 200));
                }
            }
        }

        console.info(`[Cron] Done. Processed: ${processed}, Failed: ${failed}`);

        // Clean up rate-limit windows expired more than 24h ago
        const deletedRateLimits = await prisma.apiRateLimit.deleteMany({
            where: { resetAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
        }).catch(() => ({ count: 0 }));

        return NextResponse.json({
            ok: true,
            period: yesterdayPeriod.toISOString().slice(0, 7),
            usersProcessed: processed,
            usersFailed: failed,
            expiredRateLimitsCleaned: deletedRateLimits.count,
        });
    } catch (error) {
        console.error("[Cron] recalculate-scores failed:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    return handleRecalculate(req);
}

export async function GET(req: Request) {
    return handleRecalculate(req);
}
