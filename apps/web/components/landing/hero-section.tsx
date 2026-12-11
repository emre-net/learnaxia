"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { InteractiveHeroDemo } from "@/components/landing/interactive-hero-demo";

export function HeroSection() {
    return (
        <section className="relative overflow-hidden pt-28 pb-16 md:pt-36 md:pb-24 bg-[#0B1220] border-b border-slate-800">
            {/* Crisp architectural blueprint grid */}
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b33_1px,transparent_1px),linear-gradient(to_bottom,#1e293b33_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:linear-gradient(to_bottom,#000_65%,transparent_100%)] pointer-events-none" />

            {/* Restrained directional atmospheric color accent */}
            <div className="absolute top-0 inset-x-0 h-[420px] bg-[radial-gradient(ellipse_75%_60%_at_50%_0%,rgba(56,189,248,0.14),rgba(30,58,138,0.08)_55%,transparent)] pointer-events-none" />

            <div className="container mx-auto px-4 md:px-6 max-w-6xl relative z-10">
                {/* Editorial Split Header */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end pb-12 border-b border-slate-800/90">
                    <motion.div
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.45 }}
                        className="lg:col-span-8"
                    >
                        <h1 className="text-3xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-slate-50 leading-[1.08]">
                            Notlarını, PDF&apos;lerini ve soru fotoğraflarını{" "}
                            <span className="text-sky-400">düzenli çalışma setlerine</span>{" "}
                            dönüştür.
                        </h1>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.45, delay: 0.08 }}
                        className="lg:col-span-4 space-y-6"
                    >
                        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                            Belgelerden flashcard ve test setleri çıkar, çözemediğin soruları kameradan adım adım çözdür, SM-2 aralıklı tekrarla bilginin kalıcılığını takip et.
                        </p>

                        <div className="flex flex-wrap items-center gap-3">
                            <Button
                                size="lg"
                                className="h-11 px-6 text-sm font-semibold bg-sky-400 hover:bg-sky-300 text-slate-950 rounded-[2px] transition-colors"
                                asChild
                            >
                                <Link href="/login?tab=register">
                                    Ücretsiz Başla <ArrowRight className="ml-2 h-4 w-4" />
                                </Link>
                            </Button>
                            <Button
                                variant="outline"
                                size="lg"
                                className="h-11 px-5 text-sm font-medium border-slate-700 bg-slate-900/60 hover:bg-slate-800 text-slate-100 hover:text-white rounded-[2px] transition-colors"
                                asChild
                            >
                                <Link href="/study/tutorial">
                                    Kayıt Olmadan Dene
                                </Link>
                            </Button>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-400 pt-1">
                            <Link
                                href="#how-it-works"
                                className="text-sky-400 hover:text-sky-300 border-b border-sky-400/40 pb-0.5 font-medium transition-colors"
                            >
                                Nasıl Çalışır?
                            </Link>
                            <span>Kredi kartı gerekmez</span>
                            <span>Web &amp; Android senkron</span>
                        </div>
                    </motion.div>
                </div>

                {/* Sharp Architectural Workspace Preview */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.16 }}
                    className="w-full pt-10"
                >
                    <InteractiveHeroDemo />
                </motion.div>
            </div>
        </section>
    );
}
