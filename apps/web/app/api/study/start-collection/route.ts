import { auth } from "@/auth";
import { getMobileUser } from "@/lib/auth/mobile-jwt";
import { startCollectionStudySession } from "@/domains/study/daily-session.helper";
import { NextResponse } from "next/server";
import { z } from "zod";

const BodySchema = z.object({
    collectionId: z.string().min(1),
});

export async function POST(req: Request) {
    try {
        const mobileUser = await getMobileUser(req);
        const session = mobileUser ? null : await auth();
        const userId = mobileUser?.id || session?.user?.id;
        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const raw = await req.json().catch(() => null);
        const parsed = BodySchema.safeParse(raw);
        if (!parsed.success) {
            return NextResponse.json({ error: "Geçersiz koleksiyon kimliği." }, { status: 400 });
        }

        const payload = await startCollectionStudySession(userId, parsed.data.collectionId);
        if (!payload) {
            return NextResponse.json({ error: "Bu koleksiyonda çalışılacak aktif öğe bulunamadı." }, { status: 404 });
        }

        return NextResponse.json(payload);
    } catch (error: unknown) {
        if (error instanceof Error) {
            if (error.message.startsWith("NOT_FOUND:")) {
                return NextResponse.json({ error: "Koleksiyon bulunamadı." }, { status: 404 });
            }
            if (error.message.startsWith("FORBIDDEN:")) {
                return NextResponse.json({ error: "Bu koleksiyona erişim yetkiniz yok." }, { status: 403 });
            }
        }
        console.error("[START_COLLECTION_STUDY_ERROR]:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
