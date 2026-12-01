"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import {
    LayoutDashboard,
    Library,
    Compass,
    User,
    Sparkles
} from "lucide-react"
import { motion } from "framer-motion"
import { useTranslation } from "@/lib/i18n/i18n"

export function MobileBottomNav() {
    const pathname = usePathname()
    const { t } = useTranslation()

    const routes = [
        {
            icon: LayoutDashboard,
            href: "/dashboard",
            label: t('sidebar.dashboard'),
            active: pathname === "/dashboard",
        },
        {
            icon: Library,
            href: "/dashboard/library",
            label: t('sidebar.library'),
            active: pathname === "/dashboard/library" || pathname.startsWith("/dashboard/modules"),
        },
        {
            icon: Sparkles, // Central Create / AI Action
            href: "/dashboard/create",
            label: t('sidebar.produce'),
            active: pathname.startsWith("/dashboard/create"),
            primary: true
        },
        {
            icon: Compass,
            href: "/dashboard/discover",
            label: t('sidebar.discover'),
            active: pathname === "/dashboard/discover",
        },
        {
            icon: User,
            href: "/dashboard/profile",
            label: t('sidebar.profile'),
            active: pathname === "/dashboard/profile",
        },
    ]

    return (
        <div className="lg:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-lg">
            <nav className="bg-[#121215]/95 backdrop-blur-xl rounded-[2.5rem] px-5 py-3 flex items-center justify-between border border-white/10 shadow-2xl shadow-black/60">
                {routes.map((route) => {
                    const isActive = route.active
                    const Icon = route.icon

                    if (route.primary) {
                        return (
                            <motion.div
                                key={route.href}
                                whileTap={{ scale: 0.9 }}
                                transition={{ type: "spring", stiffness: 420, damping: 24 }}
                                className="relative -top-6"
                            >
                                <Link
                                    href={route.href}
                                    aria-label={route.label}
                                    className="relative flex items-center justify-center w-14 h-14 rounded-full bg-sky-500 hover:bg-sky-400 text-zinc-950 shadow-xl shadow-sky-500/25 border-4 border-[#09090b] group transition-colors"
                                >
                                    <Icon className="h-6 w-6 text-zinc-950 group-hover:rotate-12 transition-transform duration-200" />
                                </Link>
                            </motion.div>
                        )
                    }

                    return (
                        <Link
                            key={route.href}
                            href={route.href}
                            aria-label={route.label}
                            className="flex flex-col items-center justify-center py-1 px-3 relative group active:scale-95 transition-transform duration-150"
                        >
                            {isActive && (
                                <motion.div
                                    layoutId="nav-active"
                                    className="absolute inset-0 bg-sky-500/12 rounded-2xl -z-10"
                                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                                />
                            )}
                            <Icon
                                className={cn(
                                    "h-6 w-6 transition-colors duration-200",
                                    isActive ? "text-sky-400" : "text-zinc-500 group-hover:text-zinc-100"
                                )}
                                strokeWidth={isActive ? 2.5 : 2}
                            />
                            {isActive && (
                                <motion.span
                                    layoutId="nav-active-dot"
                                    transition={{ type: "spring", stiffness: 420, damping: 28 }}
                                    className="absolute -bottom-1 w-1 h-1 rounded-full bg-sky-400"
                                />
                            )}
                        </Link>
                    )
                })}
            </nav>
        </div>
    )
}
