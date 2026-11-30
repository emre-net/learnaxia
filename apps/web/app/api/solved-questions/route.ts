export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { getMobileUser } from "@/lib/auth/mobile-jwt";
import prisma from "@/lib/prisma";
import { z } from "zod";

const SaveSolvedQuestionSchema = z.object({
    questionText: z.string().trim().min(1, "Soru metni zorunludur.").max(20000),
    solution: z.string().trim().min(1, "Çözüm metni zorunludur.").max(40000),
    imageUrl: z.string().max(4000000).optional().default(""),
    note: z.string().max(20000).optional(),
});

/**
 * Handle solved questions history and saving
 */
export async function GET(req: NextRequest) {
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

        if (!userId) return new NextResponse("Unauthorized", { status: 401 });

        const history = await prisma.solvedQuestion.findMany({
            where: { userId },
            orderBy: { createdAt: "desc" },
            take: 100,
            include: {
                notes: true
            }
        });

        return NextResponse.json(history);
    } catch (error) {
        console.error("GET Solved Questions Error:", error);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}

export async function POST(req: NextRequest) {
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

        if (!userId) return new NextResponse("Unauthorized", { status: 401 });
        const currentUserId = userId;

        const body = await req.json().catch(() => null);
        const parsed = SaveSolvedQuestionSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json({ error: parsed.error.issues[0]?.message || "Eksik veriler mevcut." }, { status: 400 });
        }
        const { questionText, solution, imageUrl, note } = parsed.data;

        const savedQuestion = await prisma.$transaction(async (tx) => {
            const created = await tx.solvedQuestion.create({
                data: {
                    userId: currentUserId,
                    questionText,
                    solution,
                    imageUrl: imageUrl || "",
                }
            });

            if (note && note.trim()) {
                await tx.note.create({
                    data: {
                        userId: currentUserId,
                        content: note.trim(),
                        solvedQuestionId: created.id,
                        title: "AI Çözüm Notu",
                        visibility: "PRIVATE",
                    }
                });
            }

            return created;
        });

        return NextResponse.json(savedQuestion);

    } catch (error) {
        console.error("POST Solved Questions Error:", error);
        return NextResponse.json({ error: "Kaydedilirken bir hata oluştu." }, { status: 500 });
    }
}
