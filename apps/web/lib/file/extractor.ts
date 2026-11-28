// pdf-parse and officeparser must be dynamically imported
// because pdf-parse references DOMMatrix which isn't available at build time

export const ALLOWED_DOCUMENT_MIME_TYPES = [
    "application/pdf",
    "text/plain",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation", // .pptx
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",   // .docx
] as const;

const EXTENSION_TO_MIME: Record<string, (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number]> = {
    ".pdf": "application/pdf",
    ".txt": "text/plain",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/**
 * Resolves a canonical supported MIME type using explicit MIME or file extension fallback
 * (mobile/desktop pickers often supply application/octet-stream or an empty MIME string).
 */
export function resolveAllowedDocumentMime(
    mimeType?: string | null,
    fileName?: string | null
): (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number] | null {
    const normalizedMime = (mimeType || "").trim().toLowerCase();
    if ((ALLOWED_DOCUMENT_MIME_TYPES as readonly string[]).includes(normalizedMime)) {
        return normalizedMime as (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number];
    }

    const lowerName = (fileName || "").trim().toLowerCase();
    for (const [ext, canonicalMime] of Object.entries(EXTENSION_TO_MIME)) {
        if (lowerName.endsWith(ext)) {
            return canonicalMime;
        }
    }

    return null;
}

export async function extractTextFromFile(buffer: Buffer, mimeType: string): Promise<string> {
    try {
        let text = "";

        // 1. PDF Handling
        if (mimeType === "application/pdf") {
            const pdfParse: any = await import("pdf-parse");
            const pdf = pdfParse.default ?? pdfParse;
            const data = await pdf(buffer);
            text = cleanText(data.text);

            // Heuristic for image-only PDFs: Very little text but large file size
            if (text.length < 100 && buffer.length > 300 * 1024) {
                throw new Error("Bu PDF salt resimden oluşuyor gibi görünüyor. Metin tabakası olmayan dosyalar işlenememektedir.");
            }
        }
        // 2. Text Handling
        else if (mimeType === "text/plain") {
            text = cleanText(buffer.toString("utf-8"));
        }
        // 3. Office Files (PPTX, DOCX) — officeparser v4 requires parseOfficeAsync for Promise return
        else if (
            mimeType === "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
            mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        ) {
            const officeParser: any = await import("officeparser");
            const parserFn = officeParser.parseOfficeAsync ?? officeParser.default?.parseOfficeAsync;
            if (typeof parserFn !== "function") {
                throw new Error("Office belge ayrıştırıcı yüklenemedi.");
            }
            const extracted = await parserFn(buffer);
            text = cleanText(typeof extracted === "string" ? extracted : String(extracted ?? ""));
        } else {
            throw new Error("Unsupported file type: " + mimeType);
        }

        if (!text || text.length < 10) {
            throw new Error("Belgede okunabilir metin bulunamadı.");
        }

        return text;

    } catch (error: any) {
        console.error("File Extraction Error:", error);
        if (error.message?.includes("resimden oluşuyor") || error.message?.includes("okunabilir metin")) {
            throw error;
        }
        throw new Error("Belge içeriği çözümlenemedi.");
    }
}

function cleanText(text: string): string {
    return text.replace(/\n\s*\n/g, '\n').trim();
}
