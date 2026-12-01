"use client";

import { useEffect, useState } from "react";
import {
    BookOpen,
    Clock,
    ShieldCheck,
    TrendingUp,
    CheckCircle2,
    Flame,
    Play,
    Plus,
    Camera,
    PenTool,
    PlusCircle,
    Map,
    Compass,
    Trophy,
    GraduationCap,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n/i18n";

import { FocusWidget } from "@/components/dashboard/focus-widget";
import { DailyReviewWidget } from "@/components/dashboard/daily-review-widget";
import { ScoreCard } from "@/components/scoring/score-card";
import { OnboardingModal } from "@/components/onboarding/onboarding-modal";
import { getModuleTypeLabel } from "@/components/shared/type-icon";
import { Skeleton } from "@/components/ui/skeleton";

interface DashboardStats {
    totalStudyMinutes: number;
    modulesStarted: number;
    totalSolved: number;
    averageAccuracy: number;
}

interface RecentModule {
    id: string;
    title: string;
    type: string;
    lastStudied: string;
    itemCount?: number;
}

// Gradient avatar helpers
const AVATAR_GRADIENTS = [
    "from-blue-500 to-violet-600",
    "from-cyan-400 to-blue-500",
    "from-emerald-400 to-cyan-500",
    "from-amber-400 to-red-500",
    "from-violet-500 to-pink-500",
];

function getAvatarGradient(name: string) {
    return AVATAR_GRADIENTS[(name?.charCodeAt(0) || 0) % AVATAR_GRADIENTS.length];
}

export default function DashboardPage() {
    const { data: session } = useSession();
    const { t, language } = useTranslation();
    const isTr = language === "tr";
    const isAdmin = (session?.user as any)?.role === "ADMIN";
    const userName = (session?.user as any)?.handle || session?.user?.name || session?.user?.email?.split('@')[0] || t('common.user');
    const firstName = userName.split(' ')[0];
    const initials = firstName.slice(0, 2).toUpperCase();
    const avatarGradient = getAvatarGradient(firstName);

    const [stats, setStats] = useState<DashboardStats>({
        totalStudyMinutes: 0,
        modulesStarted: 0,
        totalSolved: 0,
        averageAccuracy: 0,
    });
    const [recentModules, setRecentModules] = useState<RecentModule[]>([]);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);
    const [onboardingComplete, setOnboardingComplete] = useState(true);

    useEffect(() => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        async function fetchDashboardData() {
            setLoading(true);
            setFetchError(false);
            try {
                const [analyticsRes, profileRes, recentRes] = await Promise.all([
                    fetch("/api/analytics", { signal: controller.signal }),
                    fetch("/api/user/profile", { signal: controller.signal }),
                    fetch("/api/mobile/library/recent", { signal: controller.signal }),
                ]);

                if (!analyticsRes.ok && !profileRes.ok && !recentRes.ok) {
                    setFetchError(true);
                }

                const analytics = analyticsRes.ok ? await analyticsRes.json() : null;
                const profile = profileRes.ok ? await profileRes.json() : null;
                const recentData = recentRes.ok ? await recentRes.json() : null;

                setStats({
                    totalStudyMinutes: analytics?.stats?.totalStudyMinutes || 0,
                    modulesStarted: analytics?.stats?.modulesStarted || 0,
                    totalSolved: analytics?.stats?.totalSolved || 0,
                    averageAccuracy: analytics?.stats?.averageAccuracy || 0,
                });

                if (recentData?.modules && Array.isArray(recentData.modules)) {
                    setRecentModules(recentData.modules);
                }

                const settings = profile?.settings as Record<string, unknown> | null;
                setOnboardingComplete(!!settings?.onboardingComplete);
            } catch (error: any) {
                if (error?.name !== "AbortError") {
                    console.error("Dashboard stats fetch error:", error);
                }
                setFetchError(true);
            } finally {
                clearTimeout(timeoutId);
                setLoading(false);
            }
        }

        fetchDashboardData();
        return () => {
            controller.abort();
            clearTimeout(timeoutId);
        };
    }, [reloadKey]);

    const mostRecentModule = recentModules[0] || null;

    const storyBubbles = [
        {
            id: "solve",
            label: t('sidebar.solvePhoto'),
            icon: Camera,
            color: "#38bdf8",
            border: "border-sky-400/70",
            bg: "bg-sky-500/15",
            href: "/dashboard/create/solve-photo",
        },
        {
            id: "journey",
            label: isTr ? "AI Rotası" : "AI Journey",
            icon: Map,
            color: "#a855f7",
            border: "border-purple-500/70",
            bg: "bg-purple-500/15",
            href: "/dashboard/learning/create",
        },
        {
            id: "discover",
            label: t('sidebar.discover'),
            icon: Compass,
            color: "#34d399",
            border: "border-emerald-400/70",
            bg: "bg-emerald-500/15",
            href: "/dashboard/discover",
        },
        {
            id: "note",
            label: isTr ? "Yeni Not" : "New Note",
            icon: PenTool,
            color: "#f59e0b",
            border: "border-amber-500/70",
            bg: "bg-amber-500/15",
            href: "/dashboard/notes/new",
        },
        {
            id: "module",
            label: isTr ? "Yeni Modül" : "New Module",
            icon: PlusCircle,
            color: "#818cf8",
            border: "border-indigo-400/70",
            bg: "bg-indigo-500/15",
            href: "/dashboard/create",
        },
        {
            id: "leaderboard",
            label: isTr ? "Sıralama" : "Leaderboard",
            icon: Trophy,
            color: "#fb7185",
            border: "border-rose-500/70",
            bg: "bg-rose-500/15",
            href: "/dashboard/leaderboard",
        },
    ];

    return (
        <div className="flex-1 space-y-6 max-w-7xl mx-auto w-full">
            {/* Onboarding Modal */}
            <OnboardingModal completed={onboardingComplete} />

            {/* 1. Header Welcome Bar */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#121215] p-5 md:p-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-gradient-to-br ${avatarGradient} flex items-center justify-center text-lg md:text-xl font-bold text-white shadow-lg shrink-0`}>
                        {initials}
                    </div>
                    <div>
                        <h2 className="text-xl md:text-2xl font-bold tracking-tight text-[#f4f4f5]">
                            {t('dashboard.greeting', { name: firstName })}
                        </h2>
                        <div className="flex items-center gap-2 mt-1">
                            <Flame className="w-4 h-4 text-amber-400" />
                            <span className="text-xs md:text-sm text-[#a1a1aa]">
                                {isTr ? "Bugün odaklanmak için harika bir gün!" : "A great day to focus and learn!"}
                            </span>
                        </div>
                    </div>
                </div>

                {isAdmin && (
                    <Button asChild variant="outline" className="rounded-full border-sky-500/30 text-sky-400 hover:bg-sky-500/10 font-semibold gap-2 btn-press shrink-0 text-xs md:text-sm">
                        <Link href="/admin">
                            <ShieldCheck className="w-4 h-4" />
                            Admin Panel
                        </Link>
                    </Button>
                )}
            </div>

            {/* 2. Quick Discovery Story Bubbles (Mobil ile Birebir Eşit) */}
            <div className="w-full">
                <div className="flex items-center gap-3.5 sm:gap-6 overflow-x-auto no-scrollbar py-2 px-1">
                    {storyBubbles.map((story) => (
                        <Link
                            key={story.id}
                            href={story.href}
                            className="flex flex-col items-center gap-2 shrink-0 group focus:outline-none"
                        >
                            <div className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full p-[2px] border-2 ${story.border} flex items-center justify-center transition-transform duration-200 group-hover:scale-105 group-active:scale-95 bg-[#121215] shadow-lg`}>
                                <div className={`w-full h-full rounded-full ${story.bg} flex items-center justify-center`}>
                                    <story.icon className="w-6 h-6 sm:w-7 sm:h-7 transition-transform group-hover:rotate-6" style={{ color: story.color }} />
                                </div>
                            </div>
                            <span className="text-xs font-medium text-[#a1a1aa] group-hover:text-[#f4f4f5] transition-colors whitespace-nowrap">
                                {story.label}
                            </span>
                        </Link>
                    ))}
                </div>
            </div>

            {fetchError && (
                <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 p-4 flex items-center justify-between gap-4">
                    <span className="text-sm text-rose-200 font-medium">
                        {isTr ? "Panel verileri yüklenirken bir sorun oluştu." : "Could not load dashboard data."}
                    </span>
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setReloadKey((k) => k + 1)}
                        className="rounded-full border-rose-400/40 text-rose-200 hover:bg-rose-500/20"
                    >
                        {t('common.retry')}
                    </Button>
                </div>
            )}

            {/* 3. Hero: Kaldığın Yerden Devam Et (İçerik Odaklı) */}
            {loading ? (
                <Skeleton className="h-44 w-full rounded-2xl bg-[#121215]" />
            ) : mostRecentModule ? (
                <div className="rounded-2xl border border-white/[0.08] bg-[#121215] hover:border-sky-500/25 p-5 md:p-6 shadow-xl relative overflow-hidden group transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]">
                    <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/20 text-sky-400 text-xs font-semibold">
                            <Play className="w-3 h-3 fill-sky-400" />
                            <span>{t('study.moduleActions.resumeStudy')}</span>
                        </div>
                        <span className="text-xs text-zinc-400">
                            {new Date(mostRecentModule.lastStudied).toLocaleDateString(isTr ? "tr-TR" : "en-US", { day: "numeric", month: "short" })}
                        </span>
                    </div>

                    <h3 className="text-lg md:text-2xl font-bold text-[#f4f4f5] tracking-tight line-clamp-2 mb-4">
                        {mostRecentModule.title}
                    </h3>

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-medium px-3 py-1 rounded-lg bg-[#18181b] border border-white/[0.08] text-zinc-300">
                                {getModuleTypeLabel(mostRecentModule.type, language)}
                            </span>
                            {typeof mostRecentModule.itemCount === "number" && (
                                <span className="text-xs text-zinc-400 px-2.5 py-1 rounded-lg bg-[#18181b] border border-white/[0.06]">
                                    {t('common.itemsCount', { count: mostRecentModule.itemCount })}
                                </span>
                            )}
                        </div>

                        <Button asChild className="rounded-full bg-[#f4f4f5] hover:bg-zinc-200 text-zinc-950 font-bold px-6 gap-2 btn-press">
                            <Link href={`/study/${mostRecentModule.id}`}>
                                <Play className="w-4 h-4 fill-zinc-950" />
                                {isTr ? "Hemen Çalış" : "Study Now"}
                            </Link>
                        </Button>
                    </div>
                </div>
            ) : (
                <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#121215]/70 p-6 flex items-center justify-between gap-6">
                    <div className="space-y-2 max-w-lg">
                        <h3 className="text-lg font-bold text-[#f4f4f5]">
                            {isTr ? "Bugün Yeni Bir Şey Öğren" : "Learn Something New Today"}
                        </h3>
                        <p className="text-sm text-[#a1a1aa]">
                            {isTr
                                ? "İlk modülünü oluşturabilir, fotoğrafla soru çözdürebilir veya topluluk setlerini keşfedebilirsin."
                                : "Create your first module, solve a question with your camera, or explore community sets."}
                        </p>
                        <Button asChild size="sm" className="rounded-full bg-[#f4f4f5] hover:bg-zinc-200 text-zinc-950 font-bold gap-1.5 mt-2">
                            <Link href="/dashboard/create">
                                <Plus className="w-4 h-4" />
                                {isTr ? "İçerik Üret" : "Create Content"}
                            </Link>
                        </Button>
                    </div>
                    <GraduationCap className="w-14 h-14 text-zinc-800 shrink-0 hidden sm:block" />
                </div>
            )}

            {/* 4. Akıllı Tekrar & Momentum & Odaklanma (İçerik Odaklı Yerleşim) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-7 space-y-6">
                    <DailyReviewWidget />
                    <ScoreCard />
                </div>
                <div className="xl:col-span-5">
                    <FocusWidget />
                </div>
            </div>

            {/* 5. Son Aktiviteler (Mobil ile Birebir Eşit) */}
            {recentModules.length > 0 && (
                <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                        <h3 className="text-base font-semibold text-[#f4f4f5]">
                            {isTr ? "Son Aktiviteler" : "Recent Activity"}
                        </h3>
                        <Link href="/dashboard/library" className="text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors">
                            {isTr ? "Tümünü Gör →" : "View All →"}
                        </Link>
                    </div>
                    <div className="flex items-stretch gap-3.5 overflow-x-auto no-scrollbar pb-2">
                        {recentModules.slice(0, 6).map((mod) => (
                            <Link
                                key={mod.id}
                                href={`/study/${mod.id}`}
                                className="min-w-[210px] max-w-[230px] shrink-0 rounded-2xl border border-white/[0.08] bg-[#121215] hover:border-sky-500/40 p-4 flex flex-col justify-between gap-3 transition-colors"
                            >
                                <div className="space-y-2">
                                    <span className="inline-block text-[11px] font-medium px-2.5 py-0.5 rounded-md bg-[#18181b] text-sky-400 border border-white/[0.06]">
                                        {getModuleTypeLabel(mod.type, language)}
                                    </span>
                                    <h4 className="text-sm font-semibold text-zinc-100 line-clamp-2">
                                        {mod.title}
                                    </h4>
                                </div>
                                <div className="flex items-center justify-between text-xs text-zinc-400 pt-1">
                                    <span>{t('common.itemsCount', { count: mod.itemCount ?? 0 })}</span>
                                    <span className="text-sky-400 font-medium">{isTr ? "Çalış →" : "Study →"}</span>
                                </div>
                            </Link>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
