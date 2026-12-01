import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { sendPasswordResetEmail } from '@/lib/mail';
import { randomBytes } from 'crypto';
import { z } from 'zod';

const Schema = z.object({
    email: z.string().email()
});

/**
 * POST /api/mobile/forgot-password
 * Şifre sıfırlama e-postası gönderir.
 * Token 1 saat geçerli, VerificationToken tablosuna kaydedilir.
 */
export async function POST(req: Request) {
    try {
        // IP rate limit — dakikada 3 istek
        const ip = getClientIp(req);
        const limited = await checkRateLimit({
            key: `forgot_password:${ip}`,
            limit: 3,
            windowMs: 60 * 1000
        });
        if (!limited.allowed) {
            return NextResponse.json(
                { message: 'Çok fazla istek. Lütfen biraz bekleyin.' },
                { status: 429 }
            );
        }

        const body = await req.json();
        const parsed = Schema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json({ message: 'Geçersiz e-posta adresi.' }, { status: 400 });
        }

        const { email } = parsed.data;

        // Kullanıcı var mı? (Var/yok bilgisini response'a verme — timing attack önlemi)
        const user = await prisma.user.findUnique({
            where: { email: email.trim().toLowerCase() },
            select: { id: true, email: true, name: true, handle: true, password: true, status: true, deletedAt: true }
        });

        // Kullanıcı yoksa veya aktif değilse generic 200 dön (enumeration attack'ı önler)
        // OAuth ile kayıt olmuş kullanıcılar da şifre belirleyebilmelidir (web ile eşitlik)
        if (!user || user.deletedAt || user.status !== 'ACTIVE' || !user.email) {
            return NextResponse.json({ ok: true });
        }

        // Mevcut token'ları temizle
        await prisma.verificationToken.deleteMany({
            where: { identifier: `reset:${user.email}` }
        });

        // Yeni token oluştur — 1 saat geçerli
        const token = randomBytes(32).toString('hex');
        const expires = new Date(Date.now() + 60 * 60 * 1000);

        await prisma.verificationToken.create({
            data: {
                identifier: `reset:${user.email}`,
                token,
                expires
            }
        });

        const baseUrl = process.env.NEXTAUTH_URL || process.env.AUTH_URL || 'https://learnaxia.com';
        const resetUrl = `${baseUrl}/auth/reset-password?token=${token}`;

        await sendPasswordResetEmail(user.email, resetUrl, user.name || user.handle);

        return NextResponse.json({ ok: true });

    } catch (error) {
        console.error('[POST /api/mobile/forgot-password]', error);
        return NextResponse.json({ message: 'Bir hata oluştu. Lütfen tekrar deneyin.' }, { status: 500 });
    }
}
