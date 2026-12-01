import prisma from "@/lib/prisma";

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "unknown";
}

export async function checkRateLimit(opts: {
  key: string;
  limit: number;
  windowMs: number;
}) {
  const { key, limit, windowMs } = opts;
  const now = Date.now();
  const nowDate = new Date(now);

  // FIXED WINDOW: Window sınırları deterministik ve sabit.
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const windowEnd = windowStart + windowMs;
  const resetAt = new Date(windowEnd);

  const rows = await prisma.$queryRaw<{ count: number; resetAt: Date }[]>`
    INSERT INTO "ApiRateLimit" ("key", "count", "resetAt", "createdAt", "updatedAt")
    VALUES (${key}, 1, ${resetAt}, ${nowDate}, ${nowDate})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "ApiRateLimit"."resetAt" <= ${nowDate} THEN 1 ELSE "ApiRateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "ApiRateLimit"."resetAt" <= ${nowDate} THEN ${resetAt} ELSE "ApiRateLimit"."resetAt" END,
      "updatedAt" = ${nowDate}
    RETURNING "count", "resetAt"
  `;

  const row = rows[0];
  const currentCount = Number(row?.count ?? 1);
  const currentResetAt = row?.resetAt ?? resetAt;

  if (currentCount > limit) {
    return { allowed: false as const, remaining: 0, resetAt: currentResetAt };
  }

  return {
    allowed: true as const,
    remaining: Math.max(0, limit - currentCount),
    resetAt: currentResetAt,
  };
}
