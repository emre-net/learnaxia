import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

/**
 * POST/GET /api/cron/purge-deleted-accounts
 * 30 günü doldurmuş soft-deleted kullanıcı hesaplarını ve ilişkili kullanıcı verilerini kalıcı olarak siler.
 * CRON_SECRET ile korunur.
 */
async function handlePurge(req: Request) {
    const cronSecret = process.env.CRON_SECRET;
    const headerSecret = req.headers.get("x-cron-secret");
    const authHeader = req.headers.get("authorization");
    const bearerSecret = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

    if (!cronSecret || (headerSecret !== cronSecret && bearerSecret !== cronSecret)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    try {
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const expiredUsers = await prisma.user.findMany({
            where: {
                status: "DELETED",
                deletedAt: { lte: thirtyDaysAgo },
            },
            select: { id: true },
            take: 100,
        });

        let purged = 0;
        let failed = 0;

        for (const u of expiredUsers) {
            try {
                await prisma.$transaction(async (tx) => {
                    await tx.examAttempt.deleteMany({ where: { userId: u.id } });
                    await tx.exam.deleteMany({ where: { userId: u.id } });
                    await tx.weaknessReport.deleteMany({ where: { userId: u.id } });
                    await tx.pDFAsset.deleteMany({ where: { userId: u.id } });
                    await tx.paymentMethod.deleteMany({ where: { userId: u.id } });
                    await tx.invoice.deleteMany({
                        where: { subscription: { userId: u.id } },
                    });
                    await tx.subscription.deleteMany({ where: { userId: u.id } });
                    await tx.mobileRefreshToken.updateMany({
                        where: { userId: u.id },
                        data: { replacedByTokenId: null },
                    });
                    await tx.collection.deleteMany({ where: { ownerId: u.id } });

                    const ownedModules = await tx.module.findMany({
                        where: { ownerId: u.id },
                        select: { id: true },
                    });
                    const ownedModuleIds = ownedModules.map((m) => m.id);
                    if (ownedModuleIds.length > 0) {
                        await tx.module.updateMany({
                            where: { sourceModuleId: { in: ownedModuleIds } },
                            data: { sourceModuleId: null },
                        });
                    }

                    const thirdPartyForks = await tx.module.findMany({
                        where: { creatorId: u.id, ownerId: { not: u.id } },
                        select: { id: true, ownerId: true },
                    });
                    for (const fork of thirdPartyForks) {
                        await tx.module.update({
                            where: { id: fork.id },
                            data: { creatorId: fork.ownerId },
                        });
                    }

                    await tx.module.deleteMany({
                        where: { ownerId: u.id },
                    });
                    await tx.user.delete({ where: { id: u.id } });
                });
                purged += 1;
            } catch (err) {
                failed += 1;
                console.error(`[Cron purge-deleted-accounts] Failed purging user ${u.id}:`, err);
            }
        }

        const expiredRateLimits = await prisma.apiRateLimit.deleteMany({
            where: { resetAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
        }).catch(() => ({ count: 0 }));

        return NextResponse.json({
            ok: true,
            candidates: expiredUsers.length,
            purged,
            failed,
            expiredRateLimitsCleaned: expiredRateLimits.count,
        });
    } catch (error) {
        console.error("[Cron purge-deleted-accounts] Fatal error:", error);
        return NextResponse.json({ error: "Internal error" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    return handlePurge(req);
}

export async function GET(req: Request) {
    return handlePurge(req);
}
