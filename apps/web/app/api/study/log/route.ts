import { auth } from "@/auth";
import { ProgressService } from "@/domains/progress/progress.service";
import { NextResponse } from "next/server";
import { z } from "zod";

const LogResultSchema = z.object({
    sessionId: z.string(),
    itemId: z.string(),
    quality: z.number().min(0).max(5),
    durationMs: z.number().min(0)
});

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { sessionId, itemId, quality, durationMs } = LogResultSchema.parse(body);

        // Guest session bypass: guests do not write to PostgreSQL learningSession
        if (sessionId.startsWith('guest_')) {
            return NextResponse.json({
                success: true,
                isGuest: true,
                itemId,
                quality,
                durationMs
            });
        }

        const session = await auth();
        if (!session || !session.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const result = await ProgressService.recordItemResult(
            session.user.id,
            sessionId,
            itemId,
            { quality, durationMs }
        );

        return NextResponse.json(result);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json({ error: "Invalid Request", details: error.issues }, { status: 400 });
        }
        if (error instanceof Error) {
            if (error.message === "Session not found" || error.message === "Item not found") {
                return NextResponse.json({ error: error.message }, { status: 404 });
            }
            if (error.message === "Unauthorized Session Access") {
                return NextResponse.json({ error: error.message }, { status: 403 });
            }
            if (error.message === "Item does not belong to this session") {
                return NextResponse.json({ error: error.message }, { status: 400 });
            }
        }
        console.error("Log Result Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
