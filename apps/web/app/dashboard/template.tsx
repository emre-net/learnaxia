"use client";

import { motion } from "framer-motion";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Dashboard route transition wrapper.
 * Renders inside `dashboard/layout.tsx` so navigating between dashboard pages
 * smoothly settles content without remounting the sidebar or bottom nav.
 * Fullscreen routes (`fixed inset-0 z-[100]`) skip wrapper transform/opacity
 * so the dashboard sidebar stacking context never bleeds over them.
 */
export function DashboardRouteTransition({ children }: { children: ReactNode }) {
    const pathname = usePathname();
    const isFullscreenRoute = pathname.startsWith("/dashboard/learning/j/");

    if (isFullscreenRoute) {
        return <>{children}</>;
    }

    return (
        <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
            {children}
        </motion.div>
    );
}

export default function DashboardTemplate({ children }: { children: ReactNode }) {
    return <DashboardRouteTransition>{children}</DashboardRouteTransition>;
}
