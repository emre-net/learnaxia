export const dynamic = "force-dynamic";

import Link from "next/link";
import prisma from "@/lib/prisma";
import {
    Users,
    Layers,
    CheckCircle2,
    TrendingUp,
    AlertCircle,
    Activity,
    Coins,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/i18n/dictionaries";

export default async function AdminDashboardPage() {
    const dict = getDictionary("tr");
    const t = dict.admin.dashboard;

    const [userCount, moduleCount, itemCount, libraryCount, recentLogs, recentTokens] = await Promise.all([
        prisma.user.count(),
        prisma.module.count(),
        prisma.item.count(),
        prisma.userModuleLibrary.count(),
        prisma.systemLog.findMany({
            orderBy: { createdAt: "desc" },
            take: 5,
            select: { id: true, level: true, service: true, message: true, createdAt: true },
        }),
        prisma.tokenTransaction.findMany({
            orderBy: { createdAt: "desc" },
            take: 4,
            select: {
                id: true,
                amount: true,
                source: true,
                action: true,
                createdAt: true,
                user: { select: { handle: true } },
            },
        }),
    ]);

    const stats = [
        { label: t.stats.users, value: userCount, icon: Users, color: "text-sky-400", bg: "bg-sky-400/10" },
        { label: t.stats.modules, value: moduleCount, icon: Layers, color: "text-indigo-400", bg: "bg-indigo-400/10" },
        { label: t.stats.items, value: itemCount, icon: CheckCircle2, color: "text-emerald-400", bg: "bg-emerald-400/10" },
        { label: t.stats.library, value: libraryCount, icon: TrendingUp, color: "text-amber-400", bg: "bg-amber-400/10" },
    ];

    return (
        <div className="space-y-8">
            <header>
                <h1 className="text-3xl font-bold tracking-tight text-zinc-100">{t.title}</h1>
                <p className="text-zinc-400 mt-2">{t.description}</p>
            </header>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {stats.map((stat) => (
                    <div
                        key={stat.label}
                        className="p-6 rounded-3xl bg-[#121215] border border-white/[0.08] transition-all hover:border-sky-500/30 group"
                    >
                        <div className="flex items-center justify-between">
                            <div className={cn("p-3 rounded-2xl transition-colors", stat.bg)}>
                                <stat.icon className={cn("w-6 h-6", stat.color)} />
                            </div>
                        </div>
                        <div className="mt-6">
                            <p className="text-zinc-500 text-xs font-semibold uppercase tracking-wider">{stat.label}</p>
                            <h3 className="text-4xl font-bold mt-1 text-zinc-100">{stat.value}</h3>
                        </div>
                    </div>
                ))}
            </div>

            {/* Live Activity & System Health */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-6 rounded-3xl bg-[#121215] border border-white/[0.08] shadow-xl">
                    <div className="flex items-center justify-between mb-5">
                        <h2 className="text-xl font-bold flex items-center gap-3 text-zinc-100">
                            <Activity className="w-5 h-5 text-sky-400" />
                            {t.recentActivity}
                        </h2>
                        <Link href="/admin/system/logs" className="text-xs font-semibold text-sky-400 hover:underline">
                            Tümünü Gör →
                        </Link>
                    </div>
                    {recentLogs.length === 0 ? (
                        <p className="text-zinc-500 text-sm py-8 text-center">{t.noActivity}</p>
                    ) : (
                        <div className="space-y-2.5">
                            {recentLogs.map((log) => (
                                <div
                                    key={log.id}
                                    className="flex items-start justify-between gap-3 p-3.5 rounded-2xl bg-[#18181b] border border-white/[0.06]"
                                >
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span
                                                className={cn(
                                                    "text-[10px] font-bold px-2 py-0.5 rounded-full",
                                                    log.level === "ERROR" || log.level === "CRITICAL"
                                                        ? "bg-rose-500/15 text-rose-400"
                                                        : log.level === "WARN"
                                                          ? "bg-amber-500/15 text-amber-400"
                                                          : "bg-sky-500/15 text-sky-400"
                                                )}
                                            >
                                                {log.level}
                                            </span>
                                            <span className="text-xs text-zinc-500 font-mono">{log.service}</span>
                                        </div>
                                        <p className="text-sm text-zinc-200 truncate">{log.message}</p>
                                    </div>
                                    <span className="text-[11px] text-zinc-500 whitespace-nowrap">
                                        {new Date(log.createdAt).toLocaleTimeString("tr-TR", {
                                            hour: "2-digit",
                                            minute: "2-digit",
                                        })}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="p-6 rounded-3xl bg-[#121215] border border-white/[0.08] shadow-xl space-y-5">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xl font-bold flex items-center gap-3 text-zinc-100">
                            <Coins className="w-5 h-5 text-amber-400" />
                            Son Jeton Hareketleri & Durum
                        </h2>
                        <Link href="/admin/system" className="text-xs font-semibold text-sky-400 hover:underline">
                            Sistem Detayı →
                        </Link>
                    </div>
                    {recentTokens.length === 0 ? (
                        <div className="flex items-center justify-between p-4 rounded-2xl bg-[#18181b] border border-white/[0.06]">
                            <div className="flex items-center gap-2.5 text-sm text-zinc-300">
                                <AlertCircle className="w-4 h-4 text-emerald-400" />
                                Veritabanı ve Auth bağlantısı aktif
                            </div>
                            <span className="text-xs font-bold text-emerald-400">{t.operational}</span>
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {recentTokens.map((tx) => (
                                <div
                                    key={tx.id}
                                    className="flex items-center justify-between p-3.5 rounded-2xl bg-[#18181b] border border-white/[0.06]"
                                >
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium text-zinc-200 truncate">
                                            @{tx.user?.handle || "kullanıcı"} · {tx.action || tx.source}
                                        </p>
                                        <p className="text-xs text-zinc-500">{tx.source}</p>
                                    </div>
                                    <span
                                        className={cn(
                                            "text-sm font-bold tabular-nums",
                                            tx.amount >= 0 ? "text-emerald-400" : "text-zinc-300"
                                        )}
                                    >
                                        {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
