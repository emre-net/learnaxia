import prisma from '@/lib/prisma';
import crypto from 'crypto';

// PEPPER: token hash'lerine eklenen gizli sabit — DB ele geçerse bile token'ları korutur.
// Üretmek için: openssl rand -hex 32
const REFRESH_TOKEN_PEPPER = process.env.MOBILE_REFRESH_TOKEN_PEPPER || '';

if (!REFRESH_TOKEN_PEPPER && process.env.NODE_ENV === 'production') {
    console.error('[MobileRefreshService] MOBILE_REFRESH_TOKEN_PEPPER is not set in production. Refresh tokens are less secure.');
}

export class MobileRefreshService {
  private static readonly TOKEN_EXPIRY_DAYS = 90;

  /**
   * Generates a new refresh token for a user and stores its hash in the DB.
   */
  static async generate(userId: string): Promise<string> {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.TOKEN_EXPIRY_DAYS);

    await prisma.mobileRefreshToken.create({
      data: {
        userId,
        tokenHash,
        expiresAt,
      },
    });

    return rawToken;
  }

  /**
   * Verifies a raw refresh token and returns the userId if valid.
   */
  static async verify(rawToken: string): Promise<string | null> {
    const tokenHash = this.hashToken(rawToken);
    const storedToken = await prisma.mobileRefreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!storedToken || storedToken.revokedAt || storedToken.expiresAt < new Date()) {
      return null;
    }

    return storedToken.userId;
  }

  /**
   * Rotates an old refresh token for a new one.
   * IMPLEMENTS REUSE DETECTION: If a previously revoked token is sent again, 
   * this indicates a stolen token. We IMMEDIATELY revoke all tokens for this user.
   */
  static async rotate(oldRawToken: string): Promise<{ refreshToken: string } | null> {
    const tokenHash = this.hashToken(oldRawToken);
    const storedToken = await prisma.mobileRefreshToken.findUnique({
      where: { tokenHash },
    });

    if (!storedToken) return null;

    // REUSE DETECTION:
    // If token already revoked, some malicious entity might be trying to reuse it.
    if (storedToken.revokedAt) {
        console.warn(`[SECURITY ALERT] Refresh token reuse detected for userId: ${storedToken.userId}. Revoking all tokens.`);
        
        // REVOKE ALL TOKENS for this user to mitigate compromise
        await prisma.mobileRefreshToken.updateMany({
            where: { userId: storedToken.userId, revokedAt: null },
            data: { revokedAt: new Date() }
        });
        
        return null; // Force user to re-login everywhere
    }

    // EXPIRY CHECK:
    if (storedToken.expiresAt < new Date()) {
      return null;
    }

    // 1. Generate new token
    const newRawToken = crypto.randomBytes(32).toString('hex');
    const newHash = this.hashToken(newRawToken);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.TOKEN_EXPIRY_DAYS);

    // 2. Perform rotation atomically in a transaction to ensure reuse detection under concurrency
    const newToken = await prisma.$transaction(async (tx) => {
        // Create new token
        const created = await tx.mobileRefreshToken.create({
            data: {
                userId: storedToken.userId,
                tokenHash: newHash,
                expiresAt,
            }
        });

        // Claim and revoke old token only if still unrevoked
        const claimed = await tx.mobileRefreshToken.updateMany({
            where: { id: storedToken.id, revokedAt: null },
            data: { 
                revokedAt: new Date(), 
                replacedByTokenId: created.id 
            }
        });

        if (claimed.count === 0) {
            console.warn(`[SECURITY ALERT] Concurrent refresh token reuse detected for userId: ${storedToken.userId}. Revoking all tokens.`);
            await tx.mobileRefreshToken.delete({ where: { id: created.id } });
            await tx.mobileRefreshToken.updateMany({
                where: { userId: storedToken.userId, revokedAt: null },
                data: { revokedAt: new Date() }
            });
            return null;
        }

        return created;
    });

    if (!newToken) {
        return null;
    }

    return { 
        refreshToken: newRawToken 
    };
  }

  static hashToken(token: string): string {
    return crypto.createHash('sha256').update(token + REFRESH_TOKEN_PEPPER).digest('hex');
  }
}
