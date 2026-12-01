import { NextRequest, NextResponse } from "next/server";
import { LoggingService } from "@/domains/logging/logging.service";
import { auth } from "@/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { z } from "zod";

const ClientLogSchema = z.object({
    level: z.enum(["INFO", "WARN", "ERROR", "CRITICAL"]),
    message: z.string().trim().min(1).max(2000),
    stack: z.string().max(8000).optional(),
    url: z.string().max(500).optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(req: NextRequest) {
    try {
        const ip = getClientIp(req);

        // M5: DB tabanlı rate limiting — serverless cold start'ta sıfırlanmaz
        // IP başına dakikada 20 log
        const ipLimit = await checkRateLimit({
            key: `client-logs:${ip}`,
            limit: 20,
            windowMs: 60 * 1000
        });

        if (!ipLimit.allowed) {
            return NextResponse.json({ error: "Too many logs" }, { status: 429 });
        }

        const body = await req.json().catch(() => null);
        if (!body || (Array.isArray(body) && body.length === 0)) {
            return NextResponse.json({ error: "Invalid log payload" }, { status: 400 });
        }
        const rawLogs = (Array.isArray(body) ? body : [body]).slice(0, 10);
        const parsedLogs: z.infer<typeof ClientLogSchema>[] = [];
        for (const item of rawLogs) {
            const parsed = ClientLogSchema.safeParse(item);
            if (!parsed.success) {
                return NextResponse.json(
                    { error: "Invalid log item", details: parsed.error.issues },
                    { status: 400 }
                );
            }
            parsedLogs.push(parsed.data);
        }

        // Kullanıcı Bilgisi
        const session = await auth();
        const userId = session?.user?.id;
        const requestId = req.headers.get("x-request-id") || undefined;
        const userAgent = req.headers.get("user-agent") || undefined;

        for (const log of parsedLogs) {
            await LoggingService.logClient({
                level: log.level,
                message: log.message,
                stack: log.stack,
                url: log.url,
                userAgent,
                ipAddress: ip,
                metadata: {
                    ...log.metadata,
                    requestId
                },
                userId
            });
        }

        return NextResponse.json({ status: "success", count: parsedLogs.length });
    } catch (error) {
        console.error("Critical failure in /api/logs route", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
