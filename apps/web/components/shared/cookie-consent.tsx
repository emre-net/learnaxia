"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

/**
 * Cookie Consent Banner
 * KVKK ve GDPR uyumu için gerekli.
 * localStorage'da "cookie_consent" key'i ile tercih kaydedilir.
 */
export function CookieConsent() {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const consent = localStorage.getItem("cookie_consent");
        if (!consent) {
            // Küçük bir gecikmeyle göster (sayfa yüklendikten sonra)
            setTimeout(() => setVisible(true), 1500);
        }
    }, []);

    const accept = () => {
        localStorage.setItem("cookie_consent", "accepted");
        setVisible(false);
    };

    const decline = () => {
        localStorage.setItem("cookie_consent", "declined");
        setVisible(false);
    };

    if (!visible) return null;

    return (
        <div
            className="fixed bottom-20 md:bottom-0 left-0 right-0 z-50 px-4 pb-2 md:p-6"
            role="dialog"
            aria-label="Çerez bildirimi"
            aria-live="polite"
        >
            <div className="max-w-4xl mx-auto bg-[#121215]/95 backdrop-blur-xl border border-white/[0.1] rounded-2xl p-5 md:p-6 shadow-2xl shadow-black/60">
                <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
                    {/* İkon */}
                    <div className="shrink-0 w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/25 flex items-center justify-center text-xl">
                        🍪
                    </div>

                    {/* Metin */}
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-[#f4f4f5] mb-1">
                            Çerez Kullanımı
                        </p>
                        <p className="text-xs text-zinc-400 leading-relaxed">
                            Oturum güvenliğini sağlamak ve tercihlerinizi hatırlamak için zorunlu çerezler kullanıyoruz.
                            Reklam veya analitik amaçlı çerez kullanmıyoruz.{" "}
                            <Link href="/privacy" className="text-sky-400 hover:text-sky-300 transition-colors underline underline-offset-2">
                                Gizlilik Politikası
                            </Link>
                        </p>
                    </div>

                    {/* Butonlar */}
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            onClick={decline}
                            className="px-4 py-2 text-xs font-medium text-zinc-400 hover:text-[#f4f4f5] transition-colors rounded-lg hover:bg-white/5"
                            aria-label="Zorunlu olmayan çerezleri reddet"
                        >
                            Reddet
                        </button>
                        <button
                            onClick={accept}
                            className="px-5 py-2 text-xs font-bold text-zinc-950 bg-sky-400 hover:bg-sky-300 transition-colors rounded-lg"
                            aria-label="Çerezleri kabul et"
                        >
                            Kabul Et
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
