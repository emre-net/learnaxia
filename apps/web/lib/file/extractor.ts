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

const MAX_EXTRACTED_CHARS = 120_000;

export class FileValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "FileValidationError";
    }
}

export function isValidImageBuffer(buffer: Buffer): boolean {
    if (!buffer || buffer.length < 12) return false;
    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return true;
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
    ) {
        return true;
    }
    // GIF: GIF87a / GIF89a
    const gifHeader = buffer.subarray(0, 6).toString("ascii");
    if (gifHeader === "GIF87a" || gifHeader === "GIF89a") return true;
    // WEBP: RIFF....WEBP
    if (
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
    ) {
        return true;
    }
    return false;
}

export function validateDocumentMagicBytes(buffer: Buffer, mimeType: string): void {
    if (!buffer || buffer.length === 0) {
        throw new FileValidationError("Yüklenen dosya boş.");
    }
    if (mimeType === "application/pdf") {
        const head = buffer.subarray(0, 1024).toString("latin1");
        if (!head.includes("%PDF-")) {
            throw new FileValidationError("Geçersiz PDF dosya imzası.");
        }
        return;
    }
    if (
        mimeType === "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
        mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
        const isZip =
            buffer.length >= 4 &&
            buffer[0] === 0x50 &&
            buffer[1] === 0x4b &&
            ((buffer[2] === 0x03 && buffer[3] === 0x04) ||
                (buffer[2] === 0x05 && buffer[3] === 0x06) ||
                (buffer[2] === 0x07 && buffer[3] === 0x08));
        if (!isZip) {
            throw new FileValidationError("Geçersiz DOCX/PPTX arşiv imzası.");
        }
        return;
    }
    if (mimeType === "text/plain") {
        if (buffer.subarray(0, 4096).includes(0)) {
            throw new FileValidationError("Geçersiz metin dosyası (ikili veri içeriyor).");
        }
    }
}

export async function extractTextFromFile(buffer: Buffer, mimeType: string): Promise<string> {
    try {
        validateDocumentMagicBytes(buffer, mimeType);
        let text = "";

        // 1. PDF Handling
        if (mimeType === "application/pdf") {
            const pdfParse: any = await import("pdf-parse");
            const pdf = pdfParse.default ?? pdfParse;
            const data = await pdf(buffer);
            text = cleanText(data.text);

            // Heuristic for image-only PDFs: Very little text but large file size
            if (text.length < 100 && buffer.length > 300 * 1024) {
                throw new FileValidationError("Bu PDF salt resimden oluşuyor gibi görünüyor. Metin tabakası olmayan dosyalar işlenememektedir.");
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
            throw new FileValidationError("Desteklenmeyen dosya türü: " + mimeType);
        }

        if (!text || text.length < 10) {
            throw new FileValidationError("Belgede okunabilir metin bulunamadı.");
        }

        return text.length > MAX_EXTRACTED_CHARS ? text.slice(0, MAX_EXTRACTED_CHARS) : text;

    } catch (error: any) {
        if (error instanceof FileValidationError) {
            throw error;
        }
        console.error("File Extraction Error:", error);
        if (error.message?.includes("resimden oluşuyor") || error.message?.includes("okunabilir metin")) {
            throw new FileValidationError(error.message);
        }
        throw new Error("Belge içeriği çözümlenemedi.");
    }
}

function cleanText(text: string): string {
    return text.replace(/\n\s*\n/g, '\n').trim();
}
