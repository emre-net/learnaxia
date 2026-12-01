import { auth } from "@/auth";
import { getMobileUser } from "@/lib/auth/mobile-jwt";
import prisma from "@/lib/prisma";
import { getTierForScore } from "@/lib/scoring/tiers";
import { periodStart } from "@/lib/scoring/signals";
import { NextResponse } from "next/server";

type Period = 'weekly' | 'monthly' | '3month' | 'alltime';

function getWeekStartUtc(now: Date = new Date()): Date {
    const day = now.getUTCDay();
    const diff = day === 0 ? 6 : day - 1;
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - diff));
}

function getPeriodFilter(period: Exclude<Period, 'weekly'>): { gte: Date } | undefined {
    const now = new Date();
    switch (period) {
        case 'monthly':
            return { gte: periodStart(now) };
        case '3month':
            return { gte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1)) };
        case 'alltime':
        default:
            return undefined;
    }
}

/**
 * GET /api/leaderboard?period=weekly|monthly|3month|alltime&tier=all|bronze|...&limit=50
 * Liderboard — dönem + tier filtrelemeli, kullanıcı sıralamasıyla.
 * Gizlilik: Profili gizli olan kullanıcılar görünmez ama sıralama hesaba katılır.
 */
export async function GET(req: Request) {
    try {
        let currentUserId: string | undefined;

        const mobileUser = await getMobileUser(req);
        if (mobileUser?.id) {
            currentUserId = mobileUser.id;
        } else {
            const session = await auth();
            if (session?.user?.id) {
                currentUserId = session.user.id;
            }
        }

        if (!currentUserId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const rawPeriod = searchParams.get('period') ?? 'monthly';
        const period: Period =
            rawPeriod === 'weekly' || rawPeriod === 'monthly' || rawPeriod === '3month' || rawPeriod === 'alltime'
                ? rawPeriod
                : 'monthly';
        const tierFilter = searchParams.get('tier') ?? 'all';
        const rawLimit = Number.parseInt(searchParams.get('limit') ?? '50', 10);
        const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(100, rawLimit)) : 50;

        let rankedScores: { userId: string; momentum: number }[] = [];

        if (period === 'weekly') {
            const weekStart = getWeekStartUtc();
            const weeklyLogs = await prisma.studySessionLog.groupBy({
                by: ['userId'],
                where: { startedAt: { gte: weekStart } },
                _sum: { durationSec: true, cardsAttempted: true, cardsCorrect: true },
            });

            rankedScores = weeklyLogs
                .map((log) => {
                    const durationSec = log._sum.durationSec ?? 0;
                    const attempted = log._sum.cardsAttempted ?? 0;
                    const correct = log._sum.cardsCorrect ?? 0;
                    const accuracy = attempted > 0 ? correct / attempted : 0;
                    const base = (durationSec / 60) * 0.8 + attempted * 0.5;
                    const multiplier = Math.min(1.25, Math.pow(Math.max(0.01, accuracy), 1.3));
                    const momentum = Math.round(base * multiplier);
                    return { userId: log.userId, momentum };
                })
                .filter((row) => row.momentum > 0 && (tierFilter === 'all' || getTierForScore(row.momentum).key === tierFilter))
                .sort((a, b) => b.momentum - a.momentum);
        } else {
            const periodFilter = getPeriodFilter(period);
            const scores = await prisma.userScore.groupBy({
                by: ['userId'],
                where: {
                    ...(periodFilter ? { period: periodFilter } : {}),
                    finalScore: { gt: 0 },
                },
                _sum: { finalScore: true },
                orderBy: { _sum: { finalScore: 'desc' } },
            });

            rankedScores = scores
                .map((s) => ({ userId: s.userId, momentum: Math.round(s._sum.finalScore ?? 0) }))
                .filter((row) => row.momentum > 0 && (tierFilter === 'all' || getTierForScore(row.momentum).key === tierFilter))
                .sort((a, b) => b.momentum - a.momentum);
        }

        const topSlice = rankedScores.slice(0, limit);
        const sliceUserIds = topSlice.map((s) => s.userId);
        const fetchUserIds = Array.from(new Set([...sliceUserIds, currentUserId]));

        const users = await prisma.user.findMany({
            where: { id: { in: fetchUserIds }, deletedAt: null, status: 'ACTIVE' },
            select: {
                id: true,
                name: true,
                handle: true,
                image: true,
                settings: true,
            },
        });

        const userMap = new Map(users.map(u => [u.id, u]));

        const entries = topSlice
            .map((s, idx) => {
                const user = userMap.get(s.userId);
                if (!user) return null;

                const settings = (user.settings as any) ?? {};
                const isPrivate = settings.profilePrivate === true;
                const tier = getTierForScore(s.momentum);

                return {
                    rank: idx + 1,
                    userId: user.id,
                    name: isPrivate ? null : (user.name ?? 'Kullanıcı'),
                    handle: isPrivate ? null : user.handle,
                    image: isPrivate ? null : user.image,
                    momentum: s.momentum,
                    tier: {
                        key: tier.key,
                        label: tier.label,
                        labelEn: tier.labelEn,
                        emoji: tier.emoji,
                        color: tier.color,
                    },
                    isCurrentUser: user.id === currentUserId,
                };
            })
            .filter(Boolean);

        // Mevcut kullanıcının kendi sıralaması (ilk N'de yoksa)
        const myRankInList = entries.findIndex(e => e?.userId === currentUserId);
        let myEntry = null;
        if (myRankInList === -1) {
            const myIdx = rankedScores.findIndex(s => s.userId === currentUserId);
            if (myIdx !== -1) {
                const me = userMap.get(currentUserId);
                const myScore = rankedScores[myIdx].momentum;
                const myTier = getTierForScore(myScore);
                myEntry = {
                    rank: myIdx + 1,
                    userId: currentUserId,
                    name: me?.name ?? 'Sen',
                    handle: me?.handle ?? null,
                    image: me?.image ?? null,
                    momentum: myScore,
                    tier: { key: myTier.key, label: myTier.label, labelEn: myTier.labelEn, emoji: myTier.emoji, color: myTier.color },
                    isCurrentUser: true,
                };
            }
        }

        return NextResponse.json({
            period,
            entries,
            myEntry,   // null ise zaten listede
            total: rankedScores.length,
        });
    } catch (error) {
        console.error("[GET /api/leaderboard]", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
