import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getMobileUser, signMobileAccessToken } from "@/lib/auth/mobile-jwt";
import { MobileRefreshService } from "@/lib/auth/mobile-refresh";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { ChangePasswordSchema } from "@learnaxia/shared";
import { z } from "zod";

async function resolveCaller(req: Request): Promise<{ userId: string; isMobile: boolean } | null> {
    const mobileUser = await getMobileUser(req);
    if (mobileUser?.id) return { userId: mobileUser.id, isMobile: true };
    const session = await auth();
    if (session?.user?.id) return { userId: session.user.id, isMobile: false };
    return null;
}

export async function POST(req: Request) {
    try {
        const caller = await resolveCaller(req);
        if (!caller) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        const { userId, isMobile } = caller;

        const body = await req.json();
        const { currentPassword, newPassword } = ChangePasswordSchema.parse(body);

        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, email: true, name: true, role: true, password: true, status: true, deletedAt: true },
        });

        if (!user || user.deletedAt || user.status !== "ACTIVE") {
            return NextResponse.json({ error: "Kullanıcı bulunamadı" }, { status: 404 });
        }

        if (!user.password) {
            return NextResponse.json(
                { error: "Google ile oluşturulan hesaplarda bu ekrandan şifre değiştirilemez." },
                { status: 400 }
            );
        }

        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return NextResponse.json({ error: "Mevcut şifreniz hatalı." }, { status: 400 });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        const [updatedUser] = await prisma.$transaction([
            prisma.user.update({
                where: { id: userId },
                data: {
                    password: hashedPassword,
                    sessionVersion: { increment: 1 },
                },
                select: { sessionVersion: true },
            }),
            prisma.mobileRefreshToken.updateMany({
                where: { userId, revokedAt: null },
                data: { revokedAt: new Date() },
            }),
        ]);

        if (isMobile) {
            const accessToken = await signMobileAccessToken({
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                tokenVersion: updatedUser.sessionVersion,
            });
            const refreshToken = await MobileRefreshService.generate(user.id);
            return NextResponse.json({
                success: true,
                message: "Şifreniz başarıyla güncellendi.",
                accessToken,
                refreshToken,
            });
        }

        return NextResponse.json({ success: true, message: "Şifreniz başarıyla güncellendi." });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json({ error: error.issues[0]?.message || "Geçersiz veri" }, { status: 400 });
        }
        console.error("[CHANGE_PASSWORD]", error);
        return NextResponse.json({ error: "Şifre güncellenemedi" }, { status: 500 });
    }
}
