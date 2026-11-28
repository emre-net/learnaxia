"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, BookOpen, Coins, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface NotificationItem {
    id: string;
    type: "DUE_REVIEW" | "TOKEN_ALERT" | "SYSTEM";
    title: string;
    body: string;
    href: string;
    priority: "high" | "normal";
}

export function NotificationBell() {
    const [notifications, setNotifications] = useState<NotificationItem[]>([]);
    const [enabled, setEnabled] = useState(true);
    const [loaded, setLoaded] = useState(false);

    useEffect(() => {
        let active = true;
        fetch("/api/notifications")
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
                if (!active || !data) return;
                setEnabled(data.enabled !== false);
                setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
                setLoaded(true);
            })
            .catch(() => {
                if (active) setLoaded(true);
            });
        return () => {
            active = false;
        };
    }, []);

    const unreadCount = enabled ? notifications.length : 0;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    className="relative h-9 w-9 rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70"
                    aria-label="Bildirimler"
                >
                    <Bell className="h-4.5 w-4.5" />
                    {unreadCount > 0 && (
                        <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-sky-400 ring-2 ring-[#09090b]" />
                    )}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className="w-80 bg-[#121215] border border-zinc-800 text-zinc-100 rounded-2xl p-2 shadow-xl"
            >
                <DropdownMenuLabel className="flex items-center justify-between px-2 py-1.5 text-xs font-semibold text-zinc-400">
                    <span>Bildirimler</span>
                    {unreadCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400 text-[11px] font-bold">
                            {unreadCount}
                        </span>
                    )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-zinc-800" />
                {!enabled ? (
                    <div className="p-4 text-center space-y-2">
                        <p className="text-xs text-zinc-400">Uygulama içi bildirimler ayarlarda kapalı.</p>
                        <Link
                            href="/dashboard/settings"
                            className="inline-block text-xs font-semibold text-sky-400 hover:underline"
                        >
                            Ayarları Aç
                        </Link>
                    </div>
                ) : !loaded ? (
                    <div className="p-4 text-center text-xs text-zinc-500">Yükleniyor...</div>
                ) : notifications.length === 0 ? (
                    <div className="p-5 text-center space-y-1.5">
                        <CheckCircle2 className="h-6 w-6 text-emerald-400 mx-auto opacity-80" />
                        <p className="text-sm font-medium text-zinc-200">Her şey güncel</p>
                        <p className="text-xs text-zinc-500">Bugün için bekleyen tekrar veya uyarı yok.</p>
                    </div>
                ) : (
                    <div className="space-y-1 py-1">
                        {notifications.map((n) => (
                            <Link
                                key={n.id}
                                href={n.href as any}
                                className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-[#18181b] transition-colors"
                            >
                                <div className="h-8 w-8 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center shrink-0 mt-0.5">
                                    {n.type === "DUE_REVIEW" ? (
                                        <BookOpen className="h-4 w-4 text-sky-400" />
                                    ) : (
                                        <Coins className="h-4 w-4 text-amber-400" />
                                    )}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold text-zinc-100 leading-snug">{n.title}</p>
                                    <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">{n.body}</p>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
