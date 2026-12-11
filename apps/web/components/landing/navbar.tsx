"use client";

import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import { useScroll, useMotionValueEvent } from "framer-motion";
import { useState } from "react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

export function Navbar() {
    const { scrollY } = useScroll();
    const [scrolled, setScrolled] = useState(false);
    const [isOpen, setIsOpen] = useState(false);

    useMotionValueEvent(scrollY, "change", (latest) => {
        setScrolled(latest > 20);
    });

    return (
        <header
            className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-200 border-b ${
                scrolled
                    ? "bg-[#0B1220]/95 backdrop-blur-md border-slate-800 py-3"
                    : "bg-[#0B1220]/70 backdrop-blur-sm border-slate-800/50 py-4"
            }`}
        >
            <div className="container mx-auto px-4 md:px-6 max-w-6xl flex items-center justify-between">
                {/* Brand Logo & Wordmark */}
                <Link className="flex items-center gap-2.5 group" href="/">
                    <Image
                        src="/logo.png"
                        alt="Learnaxia Logo"
                        width={32}
                        height={32}
                        className="h-7 w-7 object-contain shrink-0"
                    />
                    <span className="text-base font-bold tracking-tight text-slate-100 group-hover:text-white transition-colors">
                        Learnaxia
                    </span>
                </Link>

                {/* Desktop Navigation Links */}
                <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
                    <Link
                        className="hover:text-white transition-colors"
                        href="/#how-it-works"
                    >
                        Nasıl Çalışır?
                    </Link>
                    <Link
                        className="hover:text-white transition-colors"
                        href="/#features"
                    >
                        Özellikler
                    </Link>
                    <Link
                        className="hover:text-white transition-colors"
                        href="/#methodology"
                    >
                        Metodoloji
                    </Link>
                    <Link
                        className="hover:text-white transition-colors"
                        href="/about"
                    >
                        Hakkımızda
                    </Link>
                    <Link
                        className="hover:text-white transition-colors"
                        href="/contact"
                    >
                        İletişim
                    </Link>
                </nav>

                {/* Desktop CTA Action Buttons */}
                <div className="hidden md:flex items-center gap-2.5">
                    <Button
                        variant="ghost"
                        size="sm"
                        asChild
                        className="rounded-[2px] text-slate-300 hover:text-white hover:bg-slate-800/70 font-medium"
                    >
                        <Link href="/login">Giriş Yap</Link>
                    </Button>
                    <Button
                        size="sm"
                        className="rounded-[2px] bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold px-4 transition-colors"
                        asChild
                    >
                        <Link href="/login?tab=register">
                            Ücretsiz Başla
                        </Link>
                    </Button>
                </div>

                {/* Mobile Menu Trigger */}
                <div className="md:hidden">
                    <Sheet open={isOpen} onOpenChange={setIsOpen}>
                        <SheetTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label="Menüyü aç"
                                className="rounded-[2px] text-slate-200 hover:text-white hover:bg-slate-800"
                            >
                                <Menu className="h-5 w-5" />
                            </Button>
                        </SheetTrigger>
                        <SheetContent
                            side="right"
                            className="bg-[#0B1220] border-slate-800 text-slate-100 flex flex-col justify-between pt-14 pb-8"
                        >
                            <div className="flex flex-col gap-5">
                                <Link
                                    className="text-base font-medium text-slate-300 hover:text-white transition-colors"
                                    href="/#how-it-works"
                                    onClick={() => setIsOpen(false)}
                                >
                                    Nasıl Çalışır?
                                </Link>
                                <Link
                                    className="text-base font-medium text-slate-300 hover:text-white transition-colors"
                                    href="/#features"
                                    onClick={() => setIsOpen(false)}
                                >
                                    Özellikler
                                </Link>
                                <Link
                                    className="text-base font-medium text-slate-300 hover:text-white transition-colors"
                                    href="/#methodology"
                                    onClick={() => setIsOpen(false)}
                                >
                                    Metodoloji
                                </Link>
                                <Link
                                    className="text-base font-medium text-slate-300 hover:text-white transition-colors"
                                    href="/about"
                                    onClick={() => setIsOpen(false)}
                                >
                                    Hakkımızda
                                </Link>
                                <Link
                                    className="text-base font-medium text-slate-300 hover:text-white transition-colors"
                                    href="/contact"
                                    onClick={() => setIsOpen(false)}
                                >
                                    İletişim
                                </Link>
                            </div>

                            <div className="flex flex-col gap-3 pt-6 border-t border-slate-800">
                                <Button
                                    variant="outline"
                                    asChild
                                    className="w-full rounded-[2px] border-slate-700 bg-slate-900/60 text-slate-200 hover:bg-slate-800"
                                >
                                    <Link href="/login" onClick={() => setIsOpen(false)}>
                                        Giriş Yap
                                    </Link>
                                </Button>
                                <Button
                                    asChild
                                    className="w-full rounded-[2px] bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold"
                                >
                                    <Link href="/login?tab=register" onClick={() => setIsOpen(false)}>
                                        Ücretsiz Başla
                                    </Link>
                                </Button>
                            </div>
                        </SheetContent>
                    </Sheet>
                </div>
            </div>
        </header>
    );
}
