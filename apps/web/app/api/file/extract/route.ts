import { auth } from "@/auth";
import { getMobileUser } from "@/lib/auth/mobile-jwt";
import { extractTextFromFile, FileValidationError, resolveAllowedDocumentMime } from "@/lib/file/extractor";
import { checkRateLimit } from "@/lib/rate-limit";
import { NextResponse } from "next/server";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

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

        const rateLimit = await checkRateLimit({
            key: `file-extract:${userId}`,
            limit: 25,
            windowMs: 60 * 60 * 1000,
        });
        if (!rateLimit.allowed) {
            return NextResponse.json(
                { error: "Çok fazla belge çıkarma isteği gönderdiniz. Lütfen bir süre sonra tekrar deneyin." },
                { status: 429 }
            );
        }

        const formData = await req.formData();
        const file = formData.get("file") as File | null;

        if (!file) {
            return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
        }

        if (file.size <= 0) {
            return NextResponse.json({ error: "Yüklenen dosya boş." }, { status: 400 });
        }

        const resolvedMime = resolveAllowedDocumentMime(file.type, file.name);
        if (!resolvedMime) {
            return NextResponse.json({ error: "Geçersiz dosya türü. Desteklenenler: PDF, TXT, PPTX, DOCX." }, { status: 400 });
        }

        if (file.size > MAX_FILE_SIZE) {
            return NextResponse.json({ error: "File too large. Max 10MB." }, { status: 400 });
        }

        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        const text = await extractTextFromFile(buffer, resolvedMime);

        return NextResponse.json({ text });

    } catch (error: any) {
        if (error instanceof FileValidationError) {
            return NextResponse.json({ error: error.message }, { status: 400 });
        }
        console.error("File Upload Error:", error);
        return NextResponse.json({ error: "Dosya işlenemedi. Lütfen tekrar deneyin." }, { status: 500 });
    }
}
