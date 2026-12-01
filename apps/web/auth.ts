import NextAuth from "next-auth"
import { PrismaAdapter } from "@auth/prisma-adapter"
import Google from "next-auth/providers/google"
import Credentials from "next-auth/providers/credentials"
import prisma from "@/lib/prisma"
import { authConfig } from "./auth.config"
import { z } from "zod"
import bcrypt from "bcryptjs"
import { headers, cookies } from "next/headers"
import { extractBearerToken, verifyMobileAccessToken } from "@/lib/auth/mobile-jwt"
import type { Session } from "next-auth"

const nextAuth = NextAuth({
    ...authConfig,
    adapter: PrismaAdapter(prisma),
    session: { strategy: "jwt" },
    callbacks: {
        async signIn({ user, account, profile }) {
            // Güvenlik Doğrulaması: OAuth / OIDC sağlayıcıları üzerinden otomatik hesap bağlama
            // (allowDangerousEmailAccountLinking: true) yapıldığında, sağlayıcının bu e-postayı
            // doğrulamış (email_verified) olduğunu garanti ediyoruz.
            // Bu sayede e-postası doğrulanmamış üçüncü şahıslar mevcut hesapları ele geçiremez.
            if (account?.type === "oauth" || account?.type === "oidc") {
                const isVerified = Boolean(
                    (profile as any)?.email_verified ??
                    (profile as any)?.verified_email ??
                    (profile as any)?.verified ??
                    (user as any)?.emailVerified
                );

                if (!isVerified) {
                    console.warn(`[Auth Security] OAuth login rejected: unverified email for ${user.email}`);
                    return false;
                }
            }

            if (user?.email) {
                const dbUser = await prisma.user.findUnique({
                    where: { email: user.email },
                    select: { status: true, deletedAt: true },
                });
                if (dbUser && (dbUser.deletedAt || dbUser.status !== "ACTIVE")) {
                    console.warn(`[Auth Security] Login rejected for inactive/suspended user: ${user.email}`);
                    return false;
                }
            }
            return true;
        },
        async jwt({ token, user }) {
            if (user) {
                token.id = user.id;
                token.role = (user as any).role;
                token.sessionVersion = (user as any).sessionVersion ?? 1;
                if (user.email) token.email = user.email;
                if (user.name) token.name = user.name;
                if ((user as any).handle) token.handle = (user as any).handle;
            } else if (!token.id && token.email) {
                // Recover missing ID for old sessions
                try {
                    const dbUser = await prisma.user.findUnique({ where: { email: token.email } });
                    if (dbUser) {
                        token.id = dbUser.id;
                        token.role = dbUser.role;
                        token.sessionVersion = dbUser.sessionVersion ?? 1;
                    }
                } catch(e) {}
            }
            return token;
        },
        async session({ session, user, token }) {
            if (user && session.user) {
                session.user.id = user.id;
                (session.user as any).role = (user as any).role;
                (session.user as any).sessionVersion = (user as any).sessionVersion ?? 1;
                if ((user as any).handle) (session.user as any).handle = (user as any).handle;
            } else if (token && session.user) {
                session.user.id = token.id as string;
                (session.user as any).role = token.role;
                (session.user as any).sessionVersion = (token as any).sessionVersion ?? 1;
                if (token.handle) (session.user as any).handle = token.handle;
                if (token.email) session.user.email = token.email;
                if (token.name) session.user.name = token.name;
            }
            return session;
        },
        ...authConfig.callbacks,
    },
    providers: [
        ...authConfig.providers,
        Credentials({
            async authorize(credentials) {
                try {
                    const parsedCredentials = z
                        .object({ email: z.string().email(), password: z.string().min(6) })
                        .safeParse(credentials);

                    if (parsedCredentials.success) {
                        const { email, password } = parsedCredentials.data;

                        if (
                            process.env.ADMIN_EMAIL &&
                            process.env.ADMIN_PASSWORD &&
                            email === process.env.ADMIN_EMAIL
                        ) {
                            const existingAdmin = await prisma.user.findUnique({
                                where: { email },
                                select: { id: true, password: true, role: true, sessionVersion: true, email: true, name: true, handle: true, status: true, deletedAt: true },
                            });

                            if (existingAdmin && (existingAdmin.deletedAt || existingAdmin.status !== "ACTIVE")) {
                                return null;
                            }

                            // Eğer DB'de bcrypt hash kayıtlıysa yalnızca DB hash ile doğrula (düz metin backdoor'u kapat)
                            if (existingAdmin?.password) {
                                const matchesDbHash = await bcrypt.compare(password, existingAdmin.password);
                                if (!matchesDbHash) return null;
                                return {
                                    id: existingAdmin.id,
                                    email: existingAdmin.email,
                                    name: existingAdmin.name,
                                    handle: existingAdmin.handle,
                                    role: existingAdmin.role,
                                    sessionVersion: existingAdmin.sessionVersion ?? 1,
                                };
                            }

                            // İlk kurulum bootstrap: yalnızca DB'de henüz parola yoksa ADMIN_PASSWORD ile karşılaştırıp bcrypt hash olarak DB'ye kaydet
                            if (password === process.env.ADMIN_PASSWORD) {
                                const hashedAdminPw = await bcrypt.hash(password, 10);
                                const adminUser = await prisma.user.upsert({
                                    where: { email },
                                    update: {
                                        role: "ADMIN",
                                        password: hashedAdminPw,
                                        emailVerified: new Date(),
                                    },
                                    create: {
                                        email,
                                        name: "Admin",
                                        role: "ADMIN",
                                        handle: "admin-system",
                                        password: hashedAdminPw,
                                        emailVerified: new Date(),
                                    },
                                });

                                return {
                                    id: adminUser.id,
                                    email: adminUser.email,
                                    name: adminUser.name,
                                    handle: adminUser.handle,
                                    role: "ADMIN",
                                    sessionVersion: adminUser.sessionVersion ?? 1,
                                };
                            }
                            return null;
                        }

                        const user = await prisma.user.findUnique({ where: { email } });
                        if (!user || !user.password) return null;
                        if (!user.emailVerified) return null; // Email doğrulaması zorunlu
                        if (user.deletedAt || user.status !== "ACTIVE") return null;

                        const passwordsMatch = await bcrypt.compare(password, user.password);
                        if (passwordsMatch) return user;
                    }
                    return null;
                } catch (error) {
                    console.error("[Auth] Authorize error (likely DB issue):", error);
                    return null;
                }
            },
        }),
    ],
    events: {
        async createUser({ user }) {
            try {
                if (user.id && user.email) {
                    const emailPrefix = user.email.split('@')[0];
                    const baseHandle = emailPrefix.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
                    let handle = baseHandle || `user${Math.floor(Math.random() * 10000)}`;

                    let isUnique = false;
                    let finalHandle = handle;
                    let attempts = 0;

                    while (!isUnique && attempts < 10) {
                        const existing = await prisma.user.findUnique({ where: { handle: finalHandle } });
                        if (!existing) {
                            isUnique = true;
                        } else {
                            attempts++;
                            finalHandle = `${handle}${Math.floor(Math.random() * 10000)}`;
                        }
                    }

                    await prisma.user.update({
                        where: { id: user.id },
                        data: { handle: finalHandle }
                    });
                }
            } catch (error) {
                console.error("[Auth Event] Error in createUser event:", error);
            }
        },
        async linkAccount({ user }) {
            // Hesap bağlama olayı — log'a kişisel bilgi yazmıyoruz.
        }
    }
})

const { handlers: rawHandlers, signIn: rawSignIn, signOut: rawSignOut, auth: rawAuth } = nextAuth;
export const handlers = rawHandlers as any;
export const signIn = rawSignIn as any;
export const signOut = rawSignOut as any;

export async function auth(): Promise<Session | null> {
    try {
        const session = await rawAuth() as Session | null;
        if (session?.user?.id) {
            const dbUser = await prisma.user.findUnique({
                where: { id: session.user.id },
                select: { role: true, status: true, deletedAt: true, sessionVersion: true },
            });
            const tokenVersion = (session.user as { sessionVersion?: number }).sessionVersion ?? 1;
            if (!dbUser || dbUser.deletedAt || dbUser.status !== "ACTIVE") {
                return null;
            }
            if ((dbUser.sessionVersion ?? 1) !== tokenVersion) {
                return null;
            }
            (session.user as { role?: string }).role = dbUser.role;
            return session;
        }
    } catch (e) {
        console.error("[Auth] nextAuth.auth() failed:", e)
    }

    // Fallback for mobile clients using Authorization: Bearer <accessToken>
    // Works when route handlers call auth() without relying on NextAuth cookies.
    let authorizationHeader: string | null = null
    try {
        authorizationHeader = (await headers()).get("authorization")
    } catch {
        // no-op: headers() not available in this runtime context
    }

    const bearer = extractBearerToken(authorizationHeader)
    if (!bearer) return null

    try {
        const payload = await verifyMobileAccessToken(bearer)
        const user = await prisma.user.findUnique({
            where: { id: payload.userId },
            select: { id: true, email: true, handle: true, role: true, status: true, deletedAt: true, sessionVersion: true }
        })

        if (!user || user.deletedAt || user.status !== "ACTIVE") return null
        if ((user.sessionVersion ?? 1) !== (payload.tokenVersion ?? 1)) return null

        return {
            user: {
                id: user.id,
                email: user.email ?? payload.email ?? undefined,
                handle: user.handle ?? undefined,
                name: undefined,
                role: user.role,
            } as any,
            expires: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        } as any
    } catch {
        return null
    }
}
