export const dynamic = 'force-dynamic';
export const maxDuration = 60;

import { auth } from "@/auth";
import { getMobileUser } from "@/lib/auth/mobile-jwt";
import { AIService } from "@/domains/ai/ai.service";
import { InsufficientTokensError, insufficientTokensResponse, withTokenCharge } from "@/domains/token/token.service";
import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";

const GenerateSchema = z.object({
    topic: z.string().trim().min(3).max(30000),
    types: z.array(z.enum(['FLASHCARD', 'MC', 'GAP', 'TRUE_FALSE', 'TF'])).default(['FLASHCARD', 'MC', 'GAP', 'TRUE_FALSE']),
    count: z.number().min(-1).max(30).default(5),
    focusMode: z.enum(['detailed', 'summary', 'key_concepts', 'auto']).optional()
});

import { checkRateLimit } from "@/lib/rate-limit";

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
            key: `ai-generate:${userId}`,
            limit: 15, // 15 requests
            windowMs: 60 * 60 * 1000 // per hour
        });

        if (!limitDetail.allowed) {
            return NextResponse.json({
                error: 'Çok fazla istek gönderdiniz. Lütfen bir süre sonra tekrar deneyin.',
                retryAfter: Math.ceil((limitDetail.resetAt.getTime() - Date.now()) / 1000)
            }, { status: 429 });
        }

        const body = await req.json().catch(() => null);
        const { topic, types, count, focusMode } = GenerateSchema.parse(body);

        // 1. Process Request
        const user = await prisma.user.findUnique({ where: { id: userId } });
        const language = user?.language || "tr";

        // 2. Validate Topic Meaningfulness
        const validation = await AIService.validateTopic(topic, language);
        if (!validation.isValid) {
            return NextResponse.json({
                error: validation.reason || 'Lütfen içeriğini üretmek istediğiniz konuyu daha net açıklayın. Anlamsız girişler kabul edilmemektedir.'
            }, { status: 400 });
        }

        try {
            const normalizedTypes = types.map(t => t === 'TF' ? 'TRUE_FALSE' : t);
            const { result: items, wallet } = await withTokenCharge(
                userId,
                "AI_MODULE",
                () => AIService.generateContent(topic, normalizedTypes, count, focusMode, language),
                { topic: topic.slice(0, 80), count }
            );
            return NextResponse.json({ items, wallet });
        } catch (aiError: any) {
            if (aiError instanceof InsufficientTokensError) {
                return insufficientTokensResponse(aiError);
            }
            console.error("AI Generation Failed:", aiError);

            await prisma.systemLog.create({
                data: {
                    level: "ERROR",
                    environment: process.env.NODE_ENV || "development",
                    service: "ai",
                    message: "AI Generation Route Error",
                    source: "SERVER",
                    userId: userId,
                    metadata: {
                        error: aiError.message || String(aiError),
                        type: "generation_failure"
                    }
                }
            }).catch(() => { });

            return NextResponse.json({ error: aiError.message || "İçerik üretilemedi." }, { status: 500 });
        }

    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json({ error: "Geçersiz giriş", details: error.issues }, { status: 400 });
        }
        console.error("Generate API Error:", error);
        return NextResponse.json({ error: "Sunucu hatası oluştu." }, { status: 500 });
    }
}
