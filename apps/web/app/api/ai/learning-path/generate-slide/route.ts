import { auth } from "@/auth";
import { getMobileUser } from "@/lib/auth/mobile-jwt";
import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { OpenAIAIProvider } from "@/domains/ai/openai.provider";
import { InsufficientTokensError, insufficientTokensResponse, withTokenCharge } from "@/domains/token/token.service";

const GenerateSlideSchema = z.object({
    journeyId: z.string(),
    topic: z.string(),
    depth: z.string(),
    language: z.string().default("tr"),
    item: z.object({
        order: z.number(),
        title: z.string(),
        overview: z.string().optional(),
    })
});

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

        const body = await req.json().catch(() => null);
        const parsed = GenerateSlideSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json({ error: "Invalid request payload", details: parsed.error.issues }, { status: 400 });
        }
        const { journeyId, topic, depth, language, item } = parsed.data;

        const rateLimitResult = await checkRateLimit({
            key: `ai-journey-slide:${userId}`,
            limit: 60,
            windowMs: 60 * 60 * 1000,
        });
        if (!rateLimitResult.allowed) {
            return NextResponse.json({ error: "Saatlik slayt üretim limitinize ulaştınız. Lütfen bekleyin." }, { status: 429 });
        }

        // Verify ownership
        const userLibrary = await prisma.userJourneyLibrary.findFirst({
            where: {
                userId,
                journeyId: journeyId,
            }
        });

        if (!userLibrary) {
            return NextResponse.json({ error: "Forbidden. Journey not found." }, { status: 403 });
        }

        // Check if slide already exists (idempotency)
        const existingSlide = await prisma.learningSlide.findFirst({
            where: {
                learningJourneyId: journeyId,
                order: item.order
            }
        });

        if (existingSlide) {
            return NextResponse.json({
                success: true,
                slideId: existingSlide.id,
                slide: existingSlide,
                message: "Slide already generated"
            });
        }

        const provider = new OpenAIAIProvider();

        const { result: newSlide, wallet } = await withTokenCharge(
            userId,
            "AI_JOURNEY_SLIDE",
            async () => {
                const slideResult = await provider.generateJourneySlide(item.title, topic, depth, language);
                return await prisma.learningSlide.create({
                    data: {
                        learningJourneyId: journeyId,
                        order: item.order,
                        title: slideResult.title,
                        content: slideResult.content,
                        ...(slideResult.peekingQuestion ? { peekingQuestion: slideResult.peekingQuestion } : {})
                    }
                });
            },
            { journeyId, order: item.order }
        );

        return NextResponse.json({
            success: true,
            slideId: newSlide.id,
            slide: newSlide,
            wallet,
        });

    } catch (error: any) {
        if (error instanceof InsufficientTokensError) {
            return insufficientTokensResponse(error);
        }
        console.error("Generate Slide API Error:", error);

        // Return 500 JSON properly (Vercel won't timeout since this is fast)
        return NextResponse.json({ error: "Slayt üretilirken hata oluştu." }, { status: 500 });
    }
}
