import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getMobileUser } from "@/lib/auth/mobile-jwt";
import prisma from "@/lib/prisma";
import { getUserSettings } from "@/lib/user-settings";
import { TokenService } from "@/domains/token/token.service";

export const dynamic = "force-dynamic";

export interface NotificationItem {
    id: string;
    type: "DUE_REVIEW" | "TOKEN_ALERT" | "SYSTEM";
    title: string;
    body: string;
    href: string;
    priority: "high" | "normal";
}

async function resolveUserId(req: Request): Promise<string | null> {
    const mobileUser = await getMobileUser(req);
    if (mobileUser?.id) return mobileUser.id;
    const session = await auth();
    return session?.user?.id || null;
}

export async function GET(req: Request) {
    try {
        const userId = await resolveUserId(req);
        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const [settings, dueCount, wallet] = await Promise.all([
            getUserSettings(userId),
            prisma.sM2Progress.count({
                where: {
                    userId,
                    isRetired: false,
                    nextReviewAt: { lte: new Date() },
                    item: {
                        module: {
                            status: { not: "ARCHIVED" },
                            OR: [
                                { ownerId: userId },
                                { visibility: "PUBLIC" },
                            ],
                        },
                    },
                },
            }),
            TokenService.getWalletSummary(userId),
        ]);

        const inAppEnabled = settings.inAppNotifications ?? true;
        const notifications: NotificationItem[] = [];

        if (inAppEnabled) {
            if (dueCount > 0) {
                notifications.push({
                    id: "due-review-today",
                    type: "DUE_REVIEW",
                    title: `${dueCount} kart tekrar bekliyor`,
                    body: "Günlük SM-2 tekrar kuyruğunla öğrendiklerini pekiştir.",
                    href: "/study/daily",
                    priority: "high",
                });
            }

            if (wallet.totalAvailable <= 5) {
                notifications.push({
                    id: "token-balance-low",
                    type: "TOKEN_ALERT",
                    title:
                        wallet.totalAvailable === 0
                            ? "Günlük AI jetonun tükendi"
                            : `Kalan AI jetonun: ${wallet.totalAvailable}`,
                    body: "Mobil uygulamada ödüllü video izleyerek anında +20 jeton kazanabilirsin. Manuel çalışma %100 ücretsizdir.",
                    href: "/dashboard/settings",
                    priority: "normal",
                });
            }
        }

        return NextResponse.json({
            enabled: inAppEnabled,
            dueCount,
            unreadCount: notifications.length,
            notifications,
        });
    } catch (error) {
        console.error("[NOTIFICATIONS_GET]", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
