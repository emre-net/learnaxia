import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export interface UserPreferencesSettings {
    soundEnabled?: boolean;
    showStudyTimer?: boolean;
    emailNotifications?: boolean;
    inAppNotifications?: boolean;
    moduleNotifications?: boolean;
    bookmarkedItemIds?: string[];
    journeyProgress?: Record<string, number>;
    [key: string]: unknown;
}

export async function getUserSettings(userId: string): Promise<UserPreferencesSettings> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { settings: true },
    });
    if (!user?.settings || typeof user.settings !== "object" || Array.isArray(user.settings)) {
        return {};
    }
    return user.settings as UserPreferencesSettings;
}

export async function mergeUserSettings(
    userId: string,
    updater: (current: UserPreferencesSettings) => UserPreferencesSettings
): Promise<UserPreferencesSettings> {
    return await prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<Array<{ settings: unknown }>>`
            SELECT "settings"
            FROM "User"
            WHERE "id" = ${userId}
            FOR UPDATE
        `;
        const rawSettings = rows[0]?.settings;
        const current: UserPreferencesSettings =
            rawSettings && typeof rawSettings === "object" && !Array.isArray(rawSettings)
                ? (rawSettings as UserPreferencesSettings)
                : {};
        const next = updater(current);
        await tx.user.update({
            where: { id: userId },
            data: { settings: next as Prisma.InputJsonValue },
        });
        return next;
    });
}
