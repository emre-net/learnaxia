import { getMobileUser } from "@/lib/auth/mobile-jwt";
import { extractTextFromFile, resolveAllowedDocumentMime } from "@/lib/file/extractor";
import { NextResponse } from "next/server";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: Request) {
    try {
        const user = await getMobileUser(req);
        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const formData = await req.formData();
        const file = formData.get("file") as File | null;

        if (!file) {
            return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
        }

        const resolvedMime = resolveAllowedDocumentMime(file.type, file.name);
        if (!resolvedMime) {
            return NextResponse.json(
                { error: `Geçersiz dosya türü: ${file.type || file.name}. Desteklenenler: PDF, TXT, PPTX, DOCX.` },
                { status: 400 }
            );
        }

        if (file.size > MAX_FILE_SIZE) {
            return NextResponse.json({ error: "Dosya çok büyük. Maksimum 10MB." }, { status: 400 });
        }

        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        const text = await extractTextFromFile(buffer, resolvedMime);

        return NextResponse.json({ text });

    } catch (error: any) {
        console.error("Mobile File Upload Error:", error);
        return NextResponse.json({ error: "Dosya işlenemedi. Lütfen tekrar deneyin." }, { status: 500 });
    }
}
