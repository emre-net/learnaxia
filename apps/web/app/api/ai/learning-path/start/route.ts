export const dynamic = 'force-dynamic';

import crypto from "crypto";
import { auth } from "@/auth";
import { getMobileUser } from "@/lib/auth/mobile-jwt";
import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { AIService } from "@/domains/ai/ai.service";

const StartJourneySchema = z.object({
    topic: z.string().min(2),
    depth: z
        .enum(["shallow", "standard", "deep", "basic", "comprehensive"])
        .default("standard")
        .transform((val) => (val === "basic" ? "shallow" : val === "comprehensive" ? "deep" : val)),
    syllabus: z.array(z.object({
        order: z.number(),
        title: z.string(),
        overview: z.string(),
        estimatedMinutes: z.number()
    })).min(1)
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
        const currentUserId = userId;

        const body = await req.json();
        const { topic, depth, syllabus } = StartJourneySchema.parse(body);

        const user = await prisma.user.findUnique({ where: { id: currentUserId } });
        const language = user?.language || "tr";

        // 1. Validate Topic Meaningfulness
        const validation = await AIService.validateTopic(topic, language);
        if (!validation.isValid) {
            return NextResponse.json({
                error: validation.reason || 'Lütfen öğrenmek istediğiniz konuyu daha net açıklayın. Anlamsız girişler kabul edilmemektedir.'
            }, { status: 400 });
        }

        // 2. Create the Journey + Library Record atomically in DB
        const journey = await prisma.$transaction(async (tx) => {
            const created = await tx.learningJourney.create({
                data: {
                    userId: currentUserId,
                    title: `${topic} Journey`,
                    topic,
                    depth,
                    status: "GENERATING",
                    syllabus: syllabus,
                }
            });

            await tx.userJourneyLibrary.create({
                data: {
                    userId: currentUserId,
                    journeyId: created.id,
                    role: "OWNER"
                }
            });

            return created;
        });

        return NextResponse.json({
            success: true,
            journeyId: journey.id,
            message: "Journey created. Ready for client orchestration."
        });

    } catch (error: unknown) {
        if (error instanceof z.ZodError) {
            return NextResponse.json({ error: "Invalid schema", details: error.issues }, { status: 400 });
        }

        console.error("Start Journey API Error:", error);

        const errorMsg = error instanceof Error ? error.message : "Bilinmeyen bir hata oluştu";
        const stackTrace = error instanceof Error ? error.stack : undefined;

        try {
            // Hata kaydını sistem loglarına düşür (Admin Dashboard için)
            await prisma.systemLog.create({
                data: {
                    requestId: crypto.randomUUID(),
                    level: "ERROR",
                    environment: process.env.NODE_ENV || "development",
                    service: "journey-api",
                    message: "Yolculuk (Journey) oluşturulurken kritik hata: " + errorMsg,
                    source: "SERVER",
                    stack: stackTrace
                }
            });
        } catch (logErr) {
            console.error("Failed to write to systemLog:", logErr);
        }

        return NextResponse.json({ error: "Sunucu hatası: Yolculuk başlatılamadı. Lütfen tekrar deneyin." }, { status: 500 });
    }
}
