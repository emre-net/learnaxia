import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { randomBytes } from "crypto";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendPasswordResetEmail } from "@/lib/mail";

export async function POST(req: Request) {
    try {
        const ip = req.headers.get('x-forwarded-for') || 'unknown';

        // Rate limit — IP başına dakikada 3 istek
        const ipLimit = await checkRateLimit({
            key: `forgot-pw:${ip}`,
            limit: 3,
            windowMs: 60 * 1000
        });
        if (!ipLimit.allowed) {
            return NextResponse.json({ error: 'Çok fazla istek gönderdiniz. Lütfen 1 dakika bekleyin.' }, { status: 429 });
        }

        const { email } = await req.json();

        if (!email || typeof email !== "string") {
            return NextResponse.json({ error: "E-posta adresi gereklidir." }, { status: 400 });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const user = await prisma.user.findUnique({
            where: { email: normalizedEmail },
            select: { id: true, email: true, name: true, handle: true, status: true, deletedAt: true }
        });

        if (!user || user.deletedAt || user.status !== "ACTIVE" || !user.email) {
            return NextResponse.json({ success: "Eğer bu e-posta adresi sistemimizde kayıtlıysa, şifre sıfırlama bağlantısı gönderilecektir." });
        }

        const token = randomBytes(32).toString('hex');
        const expires = new Date(Date.now() + 1000 * 60 * 60); // 1 hour

        // Varsa eskisini sil
        await prisma.verificationToken.deleteMany({
            where: { identifier: `reset:${user.email}` }
        });

        await prisma.verificationToken.create({
            data: {
                identifier: `reset:${user.email}`,
                token,
                expires
            }
        });

        const baseUrl = process.env.NEXTAUTH_URL || process.env.AUTH_URL || "https://learnaxia.com";
        const resetUrl = `${baseUrl}/auth/reset-password?token=${token}`;

        await sendPasswordResetEmail(user.email, resetUrl, user.name || user.handle);

        return NextResponse.json({ success: "Şifre sıfırlama bağlantısı e-posta adresinize gönderildi!" });
    } catch (error: any) {
        console.error("Forgot password error:", error);
        return NextResponse.json({ error: "Bir hata oluştu." }, { status: 500 });
    }
}
