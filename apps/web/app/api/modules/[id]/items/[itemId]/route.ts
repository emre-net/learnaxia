
import { auth } from "@/auth";
import { getMobileUser } from "@/lib/auth/mobile-jwt";
import { ModuleService } from "@/domains/module/module.service";
import { NextResponse } from "next/server";
import { z } from "zod";

const FlashcardContent = z.union([
    z.object({ front: z.string().min(1), back: z.string().min(1), explanation: z.string().optional(), imageUrl: z.string().optional(), image: z.string().optional() }),
    z.object({ question: z.string().min(1), answer: z.string().min(1), explanation: z.string().optional(), imageUrl: z.string().optional(), image: z.string().optional() }),
]);

const MCContent = z.object({
    question: z.string().min(1),
    options: z.array(z.string().min(1)).min(2).max(6),
    answer: z.string().optional(),
    correctAnswer: z.string().optional(),
    explanation: z.string().optional(),
    solution: z.string().optional(),
    imageUrl: z.string().optional(),
    image: z.string().optional(),
}).refine((v) => Boolean(v.answer || v.correctAnswer), { message: "Doğru seçenek zorunludur" });

const GapContent = z.object({
    text: z.string().min(1),
    answers: z.array(z.string().min(1)).min(1).optional(),
    answer: z.string().optional(),
    question: z.string().optional(),
    explanation: z.string().optional(),
    imageUrl: z.string().optional(),
    image: z.string().optional(),
});

const TFContent = z.object({
    statement: z.string().min(1).optional(),
    question: z.string().min(1).optional(),
    isTrue: z.boolean().optional(),
    answer: z.union([z.boolean(), z.string()]).optional(),
    correctAnswer: z.union([z.boolean(), z.string()]).optional(),
    explanation: z.string().optional(),
    imageUrl: z.string().optional(),
    image: z.string().optional(),
}).refine((v) => Boolean(v.statement || v.question), { message: "Doğru/Yanlış önermesi zorunludur" });

const UpdateItemSchema = z.object({
    type: z.enum(['FLASHCARD', 'MC', 'GAP', 'TRUE_FALSE']),
    content: z.union([FlashcardContent, MCContent, GapContent, TFContent, z.record(z.string(), z.unknown())]),
    order: z.number().int().min(0).optional(),
});

async function resolveUserId(req: Request): Promise<string | null> {
    const mobileUser = await getMobileUser(req);
    if (mobileUser?.id) return mobileUser.id;
    const session = await auth();
    return session?.user?.id || null;
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string; itemId: string }> }) {
    try {
        const userId = await resolveUserId(req);
        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id, itemId } = await params;
        const body = await req.json();
        const parsed = UpdateItemSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json({ error: "Validation Error", details: parsed.error.issues }, { status: 400 });
        }

        const updatedItem = await ModuleService.updateItem(userId, id, itemId, parsed.data);

        return NextResponse.json(updatedItem);
    } catch (error) {
        console.error("Update Item Error:", error);
        if (error instanceof Error) {
            if (error.message.includes("Unauthorized")) {
                return NextResponse.json({ error: "Forbidden" }, { status: 403 });
            }
            if (error.message.includes("not found")) {
                return NextResponse.json({ error: error.message }, { status: 404 });
            }
        }
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string; itemId: string }> }) {
    try {
        const userId = await resolveUserId(req);
        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id, itemId } = await params;

        await ModuleService.deleteItem(userId, id, itemId);

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Delete Item Error:", error);
        if (error instanceof Error) {
            if (error.message.includes("Unauthorized")) {
                return NextResponse.json({ error: "Forbidden" }, { status: 403 });
            }
            if (error.message.includes("not found")) {
                return NextResponse.json({ error: error.message }, { status: 404 });
            }
        }
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
