import type { NextAuthConfig } from "next-auth"
import Google from "next-auth/providers/google"
import { isAdminUser } from "./lib/auth/is-admin"

export const authConfig: NextAuthConfig = {
    pages: {
        signIn: '/login',
    },
    callbacks: {
        authorized({ auth, request: { nextUrl, headers } }) {
            const isLoggedIn = !!auth?.user;
            const isApiRequest = nextUrl.pathname.startsWith('/api/');
            const isOnDashboard = nextUrl.pathname.startsWith('/dashboard');
            const isOnAdmin = nextUrl.pathname.startsWith('/dashboard/admin') ||
                nextUrl.pathname.startsWith('/api/admin') ||
                nextUrl.pathname.startsWith('/admin');

            if (isOnAdmin) {
                if (nextUrl.pathname === '/api/admin/official-module/generate' && headers.has('x-admin-secret')) {
                    return true;
                }
                if (isLoggedIn) {
                    if (isAdminUser({ role: (auth.user as any)?.role, email: auth.user?.email })) {
                        return true;
                    }
                    if (isApiRequest) {
                        return Response.json({ error: 'Forbidden' }, { status: 403 });
                    }
                    return Response.redirect(new URL('/dashboard', nextUrl));
                }
                if (isApiRequest) {
                    return Response.json({ error: 'Unauthorized' }, { status: 401 });
                }
                return false;
            }

            if (isOnDashboard) {
                if (isLoggedIn) return true;
                return false;
            } else if (isLoggedIn) {
                if (nextUrl.pathname === '/login') {
                    return Response.redirect(new URL('/dashboard', nextUrl));
                }
            }
            return true;
        },
    },
    // Production stability
    trustHost: true,
    // AUTH_SECRET zorunludur. Production runtime'da yoksa hata fırlat.
    // Ancak derleme (next build / page data collection) aşamasında çökmemesi için fallback secret kullanılır.
    secret: process.env.AUTH_SECRET ?? (
        (process.env.NODE_ENV === 'production' && process.env.PORT)
            ? (() => {
                throw new Error('[auth] AUTH_SECRET environment variable is not set. Application cannot start.');
            })()
            : 'development-or-build-phase-secret-placeholder'
    ),
    providers: [
        Google({
            clientId: (process.env.GOOGLE_CLIENT_ID || process.env.AUTH_GOOGLE_ID)?.trim(),
            clientSecret: (process.env.GOOGLE_CLIENT_SECRET || process.env.AUTH_GOOGLE_SECRET)?.trim(),
            // ✅ KASITLI: Aynı e-posta adresiyle farklı OAuth sağlayıcılarından (Google, GitHub vb.)
            // giriş yapıldığında tek bir hesaba yönlendirilmesini sağlar.
            // Bu bir güvenlik açığı değil, UX tasarım tercihidir.
            allowDangerousEmailAccountLinking: true,
        }),
    ],
} satisfies NextAuthConfig;
