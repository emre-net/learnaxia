export const dynamic = 'force-dynamic';
export const maxDuration = 60;

import { auth } from "@/auth";
import { getMobileUser } from "@/lib/auth/mobile-jwt";
import { AIService } from "@/domains/ai/ai.service";
import { AIError } from "@/domains/ai/ai.interface";
import { InsufficientTokensError, insufficientTokensResponse, withTokenCharge } from "@/domains/token/token.service";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

import { checkRateLimit } from "@/lib/rate-limit";
import { isValidImageBuffer } from "@/lib/file/extractor";

export async function POST(req: Request) {
    try {
        let userId: string | undefined;
        const mobileUser = await getMobileUser(req);
        if (mobileUser?.id) {
            userId = mobileUser.id;
        } else {
            const session = await auth();
            if (session?.user?.id) {
                userId = session.user.id;
            }
        }

        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        // 0. Rate Limiting
        const limitDetail = await checkRateLimit({
            key: `ai-solve-photo:${userId}`,
            limit: 10, // 10 requests
            windowMs: 60 * 60 * 1000 // per hour
        });

        if (!limitDetail.allowed) {
            return NextResponse.json({
                error: 'Çok fazla resim analizi isteği gönderdiniz. Lütfen bir süre sonra tekrar deneyin.',
                retryAfter: Math.ceil((limitDetail.resetAt.getTime() - Date.now()) / 1000)
            }, { status: 429 });
        }

        const formData = await req.formData();
        const file = formData.get("file") as File;

        if (!file) {
            return NextResponse.json({ error: "Lütfen bir dosya yükleyin." }, { status: 400 });
        }

        if (!file.type.startsWith("image/")) {
            return NextResponse.json({ error: "Yalnızca resim dosyaları desteklenmektedir." }, { status: 400 });
        }

        const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
        if (file.size <= 0) {
            return NextResponse.json({ error: "Görsel dosyası boş." }, { status: 400 });
        }
        if (file.size > MAX_IMAGE_BYTES) {
            return NextResponse.json({ error: "Görsel boyutu en fazla 10MB olabilir." }, { status: 413 });
        }

        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);

        if (!isValidImageBuffer(buffer)) {
            return NextResponse.json({ error: "Geçersiz veya bozuk görsel dosyası." }, { status: 400 });
        }

        // Process Request
        let result;
        let wallet;
        try {
            const user = await prisma.user.findUnique({ where: { id: userId } });
            const language = user?.language || "tr";

            const charged = await withTokenCharge(
                userId,
                "AI_PHOTO_SOLVE",
                () => AIService.solvePhoto(buffer, file.type, language)
            );
            result = charged.result;
            wallet = charged.wallet;
        } catch (aiError) {
            console.error("AI Photo Solve Failed:", aiError);
            throw aiError;
        }

        return NextResponse.json({ ...result, wallet });

    } catch (error: any) {
        if (error instanceof InsufficientTokensError) {
            return insufficientTokensResponse(error);
        }
        console.error("Solve Photo API Error:", error);

        if (error instanceof AIError) {
            return NextResponse.json({
                error: error.message,
                code: error.code
            }, { status: 422 });
        }

        return NextResponse.json({
            error: "Soru çözülürken bir hata oluştu. Lütfen tekrar deneyin."
        }, { status: 500 });
    }
}
