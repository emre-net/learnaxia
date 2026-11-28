export const dynamic = "force-dynamic";

import os from "node:os";
import prisma from "@/lib/prisma";
import {
    Activity,
    Server,
    Database,
    ShieldCheck,
    Cpu,
    MemoryStick,
    Globe,
    Lock,
    CheckCircle2,
    AlertTriangle,
} from "lucide-react";

function formatUptime(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (h > 0) return `${h}s ${m}dk`;
    return `${m}dk`;
}

export default async function AdminSystemPage() {
    const mem = process.memoryUsage();
    const rssMb = Math.round(mem.rss / 1024 / 1024);
    const heapMb = Math.round(mem.heapUsed / 1024 / 1024);
    const load1m = os.loadavg()[0]?.toFixed(2) ?? "0.00";

    let dbHealthy = false;
    let dbLatencyMs = 0;
    let counts = { users: 0, modules: 0, systemLogs: 0, aiLogs: 0, tokenTxs: 0 };

    const t0 = performance.now();
    try {
        await prisma.$queryRaw`SELECT 1`;
        dbLatencyMs = Math.round(performance.now() - t0);
        dbHealthy = true;

        const [users, modules, systemLogs, aiLogs, tokenTxs] = await Promise.all([
            prisma.user.count(),
            prisma.module.count(),
            prisma.systemLog.count(),
            prisma.systemLog.count({ where: { service: "ai" } }),
            prisma.tokenTransaction.count(),
        ]);
        counts = { users, modules, systemLogs, aiLogs, tokenTxs };
    } catch {
        dbHealthy = false;
    }

    const envChecks = [
        { key: "AUTH_SECRET", ok: Boolean(process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET) },
        { key: "GROQ_API_KEY", ok: Boolean(process.env.GROQ_API_KEY) },
        { key: "RESEND_API_KEY", ok: Boolean(process.env.RESEND_API_KEY) },
        { key: "CRON_SECRET", ok: Boolean(process.env.CRON_SECRET) },
        { key: "SYNC_SECRET", ok: Boolean(process.env.SYNC_SECRET) },
        { key: "ADMIN_EMAIL", ok: Boolean(process.env.ADMIN_EMAIL?.trim()) },
    ];

    return (
        <div className="space-y-8">
            <header>
                <h1 className="text-3xl font-bold text-zinc-100">Sistem Sağlığı</h1>
                <p className="text-zinc-400 mt-2">
                    Anlık sunucu kaynakları, veritabanı bağlantı gecikmesi ve ortam yapılandırma durumu.
                </p>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Server Status */}
                <div className="p-6 rounded-3xl bg-[#121215] border border-white/[0.08] shadow-xl">
                    <h2 className="text-xl font-bold mb-6 flex items-center gap-3 text-zinc-100">
                        <Server className="w-5 h-5 text-sky-400" />
                        Sunucu Çalışma Zamanı
                    </h2>
                    <div className="space-y-3">
                        <HealthItem label="Node Runtime" value={process.version} icon={Activity} color="text-emerald-400" />
                        <HealthItem
                            label="Ortam / Platform"
                            value={`${process.env.NODE_ENV || "development"} (${process.platform})`}
                            icon={Globe}
                            color="text-sky-400"
                        />
                        <HealthItem label="Çalışma Süresi & Yük" value={`${formatUptime(process.uptime())} · load ${load1m}`} icon={Cpu} color="text-indigo-400" />
                        <HealthItem label="Bellek (Heap / RSS)" value={`${heapMb} MB / ${rssMb} MB`} icon={MemoryStick} color="text-amber-400" />
                    </div>
                </div>

                {/* Database Health */}
                <div className="p-6 rounded-3xl bg-[#121215] border border-white/[0.08] shadow-xl">
                    <h2 className="text-xl font-bold mb-6 flex items-center gap-3 text-zinc-100">
                        <Database className="w-5 h-5 text-emerald-400" />
                        Veritabanı Sağlığı
                    </h2>
                    <div className="space-y-3">
                        <HealthItem
                            label="PostgreSQL Durumu"
                            value={dbHealthy ? `Bağlı (${dbLatencyMs} ms)` : "Erişilemiyor"}
                            icon={ShieldCheck}
                            color={dbHealthy ? "text-emerald-400" : "text-rose-400"}
                        />
                        <HealthItem label="Kullanıcı / Modül" value={`${counts.users} / ${counts.modules}`} icon={Activity} color="text-sky-400" />
                        <HealthItem label="AI / Sistem Logu" value={`${counts.aiLogs} / ${counts.systemLogs}`} icon={Lock} color="text-indigo-400" />
                        <HealthItem label="Jeton Hareketleri" value={`${counts.tokenTxs} kayıt`} icon={Activity} color="text-amber-400" />
                    </div>
                </div>
            </div>

            {/* Env Readiness */}
            <div className="p-6 rounded-3xl bg-[#121215] border border-white/[0.08] shadow-xl">
                <h2 className="text-lg font-bold mb-4 text-zinc-100">Ortam Yapılandırma Kontrolleri</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {envChecks.map((check) => (
                        <div
                            key={check.key}
                            className="flex items-center justify-between p-4 rounded-2xl bg-[#18181b] border border-white/[0.06]"
                        >
                            <span className="text-sm font-mono text-zinc-300">{check.key}</span>
                            {check.ok ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                                    <CheckCircle2 className="w-4 h-4" /> Hazır
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400">
                                    <AlertTriangle className="w-4 h-4" /> Eksik
                                </span>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

function HealthItem({ label, value, icon: Icon, color }: { label: string; value: string; icon: any; color: string }) {
    return (
        <div className="flex items-center justify-between p-4 rounded-2xl bg-[#18181b] border border-white/[0.06]">
            <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-[#121215] border border-white/[0.08]">
                    <Icon className={`w-4 h-4 ${color}`} />
                </div>
                <span className="text-zinc-300 text-sm font-medium">{label}</span>
            </div>
            <span className="font-semibold text-sm text-zinc-100">{value}</span>
        </div>
    );
}
