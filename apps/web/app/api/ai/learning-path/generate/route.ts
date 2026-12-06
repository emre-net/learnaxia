import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getMobileUser } from '@/lib/auth/mobile-jwt';
import prisma from '@/lib/prisma';
import { AIService } from '@/domains/ai/ai.service';
import { checkRateLimit } from '@/lib/rate-limit';
import { InsufficientTokensError, insufficientTokensResponse, withTokenCharge } from '@/domains/token/token.service';
import { z } from 'zod';

const GeneratePathSchema = z.object({
    topic: z.string().trim().min(2, 'Konu en az 2 karakter olmalıdır.').max(200),
    goal: z.string().trim().max(1000).optional(),
    depth: z.enum(['shallow', 'standard', 'deep']).optional().default('standard'),
    sourceContent: z.string().trim().max(18000).optional(),
    language: z.enum(['tr', 'en']).optional(),
});

export async function POST(req: Request) {
    try {
        const rawBody = await req.json().catch(() => null);
        const parsed = GeneratePathSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || 'Topic is required' },
                { status: 400 }
            );
        }

        const { topic, goal, depth, sourceContent, language } = parsed.data;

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
            return NextResponse.json({ error: 'Bu özelliği kullanmak için giriş yapmalısınız.' }, { status: 401 });
        }

        // Rate limit — saatte 10 AI isteği
        const rateLimitResult = await checkRateLimit({
            key: `ai-journey:${userId}`,
            limit: 10,
            windowMs: 60 * 60 * 1000
        });
        if (!rateLimitResult.allowed) {
            return NextResponse.json({ error: 'Saatlik AI kullanım limitinize ulaştınız. Lütfen bekleyin.' }, { status: 429 });
        }

        const user = await prisma.user.findUnique({ where: { id: userId }, select: { language: true } });
        const userLang = language || user?.language || "tr";

        const validation = await AIService.validateTopic(topic, userLang);
        if (!validation.isValid) {
            return NextResponse.json({
                error: validation.reason || 'Lütfen öğrenmek istediğiniz konuyu daha net açıklayın. Anlamsız girişler kabul edilmemektedir.'
            }, { status: 400 });
        }

        const combinedGoal = sourceContent
            ? `${goal || 'Belge içeriğini adım adım öğrenmek'}\n\nKAYNAK BELGE İÇERİĞİ:\n${sourceContent.slice(0, 12000)}`
            : (goal || '');

        // Execute Syllabus Generation via AI with atomic token charge + refund on failure
        const { result: syllabus, wallet } = await withTokenCharge(
            userId,
            "AI_JOURNEY_SYLLABUS",
            () => AIService.generateSyllabus(topic, combinedGoal, depth, userLang),
            { topic: topic.slice(0, 80), depth, hasSource: Boolean(sourceContent) }
        );

        return NextResponse.json({
            success: true,
            syllabus,
            wallet,
        });

    } catch (error: unknown) {
        if (error instanceof InsufficientTokensError) {
            return insufficientTokensResponse(error);
        }
        console.error('[LEARNING_PATH_GENERATE_ERROR]:', error);
        return NextResponse.json({ error: 'Internal server error while generating syllabus' }, { status: 500 });
    }
}
