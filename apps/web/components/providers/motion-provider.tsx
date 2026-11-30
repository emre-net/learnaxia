"use client";

import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Global Framer Motion configuration enforcing OS `prefers-reduced-motion`
 * across all client motion transitions on Web.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
    return (
        <MotionConfig reducedMotion="user">
            {children}
        </MotionConfig>
    );
}
