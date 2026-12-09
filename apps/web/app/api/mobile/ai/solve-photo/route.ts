import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getMobileUser } from '@/lib/auth/mobile-jwt';
import { AIService } from '@/domains/ai/ai.service';
import { AIError } from '@/domains/ai/ai.interface';
import { isValidImageBuffer } from '@/lib/file/extractor';
import { InsufficientTokensError, insufficientTokensResponse, withTokenCharge } from '@/domains/token/token.service';
import { checkRateLimit } from '@/lib/rate-limit';

export const maxDuration = 60;

export async function POST(req: Request) {
    try {
        const user = await getMobileUser(req);
        if (!user) {
            return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
        }

        const rateLimit = await checkRateLimit({
            key: `mobile-ai-solve-photo:${user.id}`,
            limit: 5,
            windowMs: 60 * 1000,
        });
        if (!rateLimit.allowed) {
            return NextResponse.json({ message: 'Rate limit exceeded. Try again later.' }, { status: 429 });
        }

        const formData = await req.formData();
        const file = formData.get("file") as File | null;
        const thumbnailRaw = formData.get("thumbnail");

        if (!file) {
            return NextResponse.json({ message: 'No file provided' }, { status: 400 });
        }
        if (file.type && !file.type.startsWith('image/')) {
            return NextResponse.json({ message: 'Invalid file type. Please upload an image.' }, { status: 400 });
        }

        const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
        if (file.size <= 0) {
            return NextResponse.json({ message: 'Empty image file.' }, { status: 400 });
        }
        if (file.size > MAX_FILE_SIZE) {
            return NextResponse.json({ message: 'File is too large (max 10MB)' }, { status: 413 });
        }

        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        if (!isValidImageBuffer(buffer)) {
            return NextResponse.json({ message: 'Geçersiz veya bozuk görsel dosyası.' }, { status: 400 });
        }

        const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
        const language = dbUser?.language || "tr";

        const validThumbnail =
            typeof thumbnailRaw === "string" &&
            thumbnailRaw.startsWith("data:image/") &&
            thumbnailRaw.length <= 350_000
                ? thumbnailRaw
                : "";

        const { result: resolved, wallet } = await withTokenCharge(
            user.id,
            "AI_PHOTO_SOLVE",
            async () => {
                const result = await AIService.solvePhoto(buffer, file.type, language);
                const savedQuestion = await prisma.solvedQuestion.create({
                    data: {
                        userId: user.id,
                        imageUrl: validThumbnail,
                        questionText: result.questionText,
                        solution: result.solution
                    }
                });
                return { result, savedQuestion };
            },
            { platform: "mobile" }
        );

        return NextResponse.json({
            id: resolved.savedQuestion.id,
            imageUrl: resolved.savedQuestion.imageUrl,
            questionText: resolved.result.questionText,
            solution: resolved.result.solution,
            wallet,
        });
    } catch (error: any) {
        if (error instanceof InsufficientTokensError) {
            return insufficientTokensResponse(error);
        }
        console.error('Mobile Vision API Error:', error);
        if (error instanceof AIError) {
            const safeMessages: Record<string, string> = {
                'VISION_FAILED': 'Görüntü analiz edilemedi. Lütfen net bir fotoğraf yükleyin.',
                'AUTH_ERROR': 'AI servisine erişilemedi. Lütfen tekrar deneyin.',
                'RATE_LIMIT': 'Fazla istek gönderildi. Lütfen bir süre bekleyin.',
                'UNKNOWN': 'Soru çözülemedi. Lütfen tekrar deneyin.',
            };
            const safeMessage = safeMessages[error.code] ?? safeMessages['UNKNOWN'];
            return NextResponse.json({ message: safeMessage, code: error.code }, { status: 422 });
        }
        return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
    }
}
