import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { generateVerificationToken } from "@/lib/tokens";
import { sendVerificationEmail } from "@/lib/mail";
import { z } from "zod";

const ResendSchema = z.object({
    email: z.string().trim().email("Geçersiz e-posta adresi."),
});

export async function POST(req: Request) {
    try {
        const ip = getClientIp(req);
        const ipLimit = await checkRateLimit({
            key: `resend-verify-ip:${ip}`,
            limit: 5,
            windowMs: 15 * 60 * 1000,
        });
        if (!ipLimit.allowed) {
            return NextResponse.json(
                { error: "Çok fazla doğrulama isteği gönderdiniz. Lütfen daha sonra tekrar deneyin." },
                { status: 429 }
            );
        }

        const body = await req.json().catch(() => null);
        const parsed = ResendSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || "Geçersiz e-posta adresi." },
                { status: 400 }
            );
        }

        const email = parsed.data.email.toLowerCase();
        const emailLimit = await checkRateLimit({
            key: `resend-verify-email:${email}`,
            limit: 3,
            windowMs: 60 * 60 * 1000,
        });
        if (!emailLimit.allowed) {
            return NextResponse.json(
                { error: "Bu adres için saatlik doğrulama e-postası limiti aşıldı." },
                { status: 429 }
            );
        }

        const user = await prisma.user.findUnique({
            where: { email },
            select: { id: true, email: true, emailVerified: true, status: true, deletedAt: true },
        });

        // Account enumeration koruması: her geçerli durumda standart mesaj döndür
        if (user && !user.emailVerified && !user.deletedAt && user.status === "ACTIVE" && user.email) {
            const verificationToken = await generateVerificationToken(user.email);
            await sendVerificationEmail(user.email, verificationToken.token);
        }

        return NextResponse.json({
            ok: true,
            message: "Hesap doğrulanmamışsa yeni doğrulama bağlantısı e-posta adresinize gönderildi.",
        });
    } catch (error) {
        console.error("[POST /api/auth/resend-verification]", error);
        return NextResponse.json({ error: "Doğrulama e-postası gönderilemedi." }, { status: 500 });
    }
}
