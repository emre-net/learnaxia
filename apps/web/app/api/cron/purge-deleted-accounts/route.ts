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
                    await tx.collection.deleteMany({ where: { ownerId: u.id } });
                    await tx.module.deleteMany({
                        where: {
                            OR: [{ ownerId: u.id }, { creatorId: u.id }],
                        },
                    });
                    await tx.user.delete({ where: { id: u.id } });
                });
                purged += 1;
            } catch (err) {
                failed += 1;
                console.error(`[Cron purge-deleted-accounts] Failed purging user ${u.id}:`, err);
            }
        }

        return NextResponse.json({
            ok: true,
            candidates: expiredUsers.length,
            purged,
            failed,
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
