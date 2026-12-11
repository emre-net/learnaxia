"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    RotateCw,
    CheckCircle2,
    Brain,
    FileText,
    Camera
} from "lucide-react";

interface SampleCard {
    category: string;
    topic: string;
    question: string;
    answer: string;
    keyPoints: string[];
    difficulty: string;
}

const SAMPLE_CARDS: SampleCard[] = [
    {
        category: "Tıp & Farmakoloji",
        topic: "Otonom Sinir Sistemi",
        question: "Beta-1 adrenerjik reseptör agonistlerinin kalp üzerindeki birincil fizyolojik etkileri nelerdir?",
        answer: "SA düğümünde otomatisiteyi, AV düğümde iletim hızını ve ventriküler miyokardda kasılma gücünü (pozitif inotrop ve kronotrop etki) artırır.",
        keyPoints: ["Pozitif Kronotropi (Nabız artışı)", "Pozitif İnotropi (Kasılma gücü)", "Pozitif Dromotropi (İletim hızı)"],
        difficulty: "Orta"
    },
    {
        category: "Hukuk & Mevzuat",
        topic: "Medeni Hukuk / Hak Ehliyeti",
        question: "Türk Medeni Kanunu'na göre hak ehliyeti ne zaman başlar ve hangi şartlara bağlıdır?",
        answer: "Hak ehliyeti, çocuğun sağ olarak tamamıyla doğduğu andan itibaren başlar; ancak çocuk sağ doğmak koşuluyla ana rahmine düştüğü andan itibaren hak ehliyetine sahiptir.",
        keyPoints: ["Tam ve sağ doğum kuralı", "Cenin dönemi şartlı koruma", "TMK Madde 28"],
        difficulty: "Temel"
    },
    {
        category: "Yazılım & Mimari",
        topic: "Dağıtık Sistemler",
        question: "CAP Teoremi'ne göre ağ bölümlenmesi (Network Partition) anında neden Consistency ve Availability aynı anda sağlanamaz?",
        answer: "İki düğüm arasındaki bağlantı koptuğunda, sisteme gelen bir yazma isteği ya reddedilmelidir (Availability feda edilir) ya da kabul edilip diğer düğümle tutarsız kalmalıdır (Consistency feda edilir).",
        keyPoints: ["P (Partition Tolerance) kaçınılmazdır", "CP: Tutarlılık öncelikli", "AP: Erişilebilirlik öncelikli"],
        difficulty: "İleri"
    }
];

export function InteractiveHeroDemo() {
    const [activeTab, setActiveTab] = useState<"flashcard" | "extractor" | "solver">("flashcard");
    const [cardIndex, setCardIndex] = useState(0);
    const [isFlipped, setIsFlipped] = useState(false);
    const [sm2Schedule, setSm2Schedule] = useState<{ quality: number; days: number } | null>(null);

    const currentCard = SAMPLE_CARDS[cardIndex];

    const handleRating = (quality: number, days: number) => {
        setSm2Schedule({ quality, days });
        setTimeout(() => {
            setIsFlipped(false);
            setSm2Schedule(null);
            setCardIndex((prev) => (prev + 1) % SAMPLE_CARDS.length);
        }, 1200);
    };

    return (
        <div className="w-full border border-slate-700/80 bg-[#0E1729] shadow-2xl shadow-slate-950/60">
            {/* Architectural Top Bar */}
            <div className="px-4 sm:px-6 border-b border-slate-800 bg-[#0A1221] flex flex-wrap items-center justify-between gap-2">
                <div className="py-3 flex items-center gap-2.5 text-xs font-mono text-slate-400">
                    <span className="w-2 h-2 bg-emerald-400 inline-block" />
                    <span>learnaxia / study-preview</span>
                </div>

                {/* Flush Architectural Tabs */}
                <div className="flex items-stretch text-xs overflow-x-auto">
                    <button
                        type="button"
                        onClick={() => setActiveTab("flashcard")}
                        className={`px-3.5 py-3 border-b-2 transition-colors font-medium flex items-center gap-1.5 whitespace-nowrap ${
                            activeTab === "flashcard"
                                ? "border-sky-400 text-white bg-slate-900/50"
                                : "border-transparent text-slate-400 hover:text-slate-200"
                        }`}
                    >
                        <Brain className="w-3.5 h-3.5 text-sky-400" />
                        <span>Aralıklı Tekrar (SM-2)</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab("extractor")}
                        className={`px-3.5 py-3 border-b-2 transition-colors font-medium flex items-center gap-1.5 whitespace-nowrap ${
                            activeTab === "extractor"
                                ? "border-amber-400 text-white bg-slate-900/50"
                                : "border-transparent text-slate-400 hover:text-slate-200"
                        }`}
                    >
                        <FileText className="w-3.5 h-3.5 text-amber-400" />
                        <span>PDF Analizi</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab("solver")}
                        className={`px-3.5 py-3 border-b-2 transition-colors font-medium flex items-center gap-1.5 whitespace-nowrap ${
                            activeTab === "solver"
                                ? "border-emerald-400 text-white bg-slate-900/50"
                                : "border-transparent text-slate-400 hover:text-slate-200"
                        }`}
                    >
                        <Camera className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Soru Çözücü</span>
                    </button>
                </div>
            </div>

            {/* Content Area */}
            <div className="p-5 sm:p-8 min-h-[360px] flex flex-col justify-between">
                {activeTab === "flashcard" && (
                    <div className="space-y-6">
                        {/* Meta Row */}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-3 border-b border-slate-800/80">
                            <div className="flex items-center gap-2.5">
                                <span className="px-2 py-0.5 border-l-2 border-sky-400 bg-sky-500/10 text-sky-300 font-medium">
                                    {currentCard.category}
                                </span>
                                <span className="text-slate-400 font-mono">{currentCard.topic}</span>
                            </div>
                            <span className="text-slate-400 font-mono">
                                Kart {cardIndex + 1} / {SAMPLE_CARDS.length}
                            </span>
                        </div>

                        {/* Interactive Sharp Card Surface */}
                        <div
                            onClick={() => !sm2Schedule && setIsFlipped(!isFlipped)}
                            className="relative min-h-[185px] p-6 border border-slate-700/90 bg-[#121E36] hover:border-sky-400/50 cursor-pointer transition-colors flex flex-col justify-between group"
                        >
                            <div>
                                <div className="flex items-center justify-between mb-3 text-xs text-slate-400">
                                    <span className="font-mono font-semibold text-sky-300">
                                        {isFlipped ? "Cevap & Açıklama" : "Soru / Kavram"}
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 text-slate-400 group-hover:text-sky-300 transition-colors">
                                        <RotateCw className="w-3.5 h-3.5" />
                                        {isFlipped ? "Ön yüze dön" : "Kartı çevir"}
                                    </span>
                                </div>

                                <AnimatePresence mode="wait">
                                    {!isFlipped ? (
                                        <motion.div
                                            key="front"
                                            initial={{ opacity: 0, y: 4 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -4 }}
                                            transition={{ duration: 0.16 }}
                                        >
                                            <p className="text-base sm:text-lg font-medium text-slate-50 leading-relaxed">
                                                {currentCard.question}
                                            </p>
                                        </motion.div>
                                    ) : (
                                        <motion.div
                                            key="back"
                                            initial={{ opacity: 0, y: 4 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -4 }}
                                            transition={{ duration: 0.16 }}
                                            className="space-y-3"
                                        >
                                            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                                                {currentCard.answer}
                                            </p>
                                            <div className="flex flex-wrap gap-2 pt-1">
                                                {currentCard.keyPoints.map((point, i) => (
                                                    <span
                                                        key={i}
                                                        className="px-2 py-0.5 text-[11px] bg-slate-900/90 text-slate-200 border border-slate-700"
                                                    >
                                                        ✓ {point}
                                                    </span>
                                                ))}
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>

                            <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                                <span>
                                    Zorluk: <strong className="text-slate-200">{currentCard.difficulty}</strong>
                                </span>
                                <span className="text-[11px] text-slate-400">Önizlemek için karta tıkla</span>
                            </div>
                        </div>

                        {/* SM-2 Feedback Buttons */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <span className="text-xs text-slate-300">
                                {isFlipped ? "Hatırlama durumunuzu seçin:" : "Cevabı gördükten sonra aralığı belirleyin:"}
                            </span>

                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => handleRating(1, 1)}
                                    disabled={!isFlipped || !!sm2Schedule}
                                    className={`px-3 py-1.5 rounded-[2px] text-xs font-medium border transition-colors ${
                                        !isFlipped
                                            ? "opacity-40 cursor-not-allowed border-slate-800 text-slate-500"
                                            : "border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
                                    }`}
                                >
                                    Zorlandı (1 gün)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleRating(3, 4)}
                                    disabled={!isFlipped || !!sm2Schedule}
                                    className={`px-3 py-1.5 rounded-[2px] text-xs font-medium border transition-colors ${
                                        !isFlipped
                                            ? "opacity-40 cursor-not-allowed border-slate-800 text-slate-500"
                                            : "border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                                    }`}
                                >
                                    İyi (4 gün)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleRating(5, 9)}
                                    disabled={!isFlipped || !!sm2Schedule}
                                    className={`px-3 py-1.5 rounded-[2px] text-xs font-medium border transition-colors ${
                                        !isFlipped
                                            ? "opacity-40 cursor-not-allowed border-slate-800 text-slate-500"
                                            : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20"
                                    }`}
                                >
                                    Kolay (9 gün)
                                </button>
                            </div>
                        </div>

                        {sm2Schedule && (
                            <motion.div
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="px-4 py-2.5 border-l-2 border-emerald-400 bg-emerald-500/10 text-emerald-200 text-xs flex items-center justify-between gap-2"
                            >
                                <span className="flex items-center gap-2">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                                    <span>
                                        SM-2 hesapladı: Bu kart <strong>{sm2Schedule.days} gün sonra</strong> tekrar listene eklenecek.
                                    </span>
                                </span>
                                <span className="font-mono text-[11px] text-emerald-300 shrink-0">SM-2 Güncellendi</span>
                            </motion.div>
                        )}
                    </div>
                )}

                {activeTab === "extractor" && (
                    <div className="space-y-5">
                        <div className="p-4 border-l-2 border-amber-400 border border-slate-800 bg-[#121E36] flex items-start gap-4">
                            <div className="p-2.5 bg-amber-500/10 border border-amber-500/25 text-amber-300 shrink-0">
                                <FileText className="w-5 h-5" />
                            </div>
                            <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h4 className="text-sm font-semibold text-slate-100">Biyokimya_Hücresel_Solunum.pdf</h4>
                                    <span className="text-[11px] px-2 py-0.5 bg-slate-900 border border-slate-700 text-slate-300 font-mono">
                                        38 Sayfa
                                    </span>
                                </div>
                                <p className="text-xs text-slate-300 leading-relaxed">
                                    Belge bölümlendi: 24 kritik flashcard, 6 çoktan seçmeli soru ve 3 sayfalık kavram özeti çıkarıldı.
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 border border-slate-800 divide-y sm:divide-y-0 sm:divide-x divide-slate-800 bg-[#0C1425] text-xs">
                            <div className="p-4">
                                <span className="text-slate-400 text-[11px] block">Üretilen Kart</span>
                                <strong className="text-base text-slate-100 font-mono">24 Kart</strong>
                            </div>
                            <div className="p-4">
                                <span className="text-slate-400 text-[11px] block">Soru Çeşitliliği</span>
                                <strong className="text-base text-emerald-400 font-mono">Flashcard + MC</strong>
                            </div>
                            <div className="p-4">
                                <span className="text-slate-400 text-[11px] block">Desteklenen Format</span>
                                <strong className="text-base text-sky-400 font-mono">PDF · DOCX · PPTX</strong>
                            </div>
                        </div>

                        <div className="pt-3 border-t border-slate-800 text-xs text-slate-300 flex items-center justify-between">
                            <span>Dosyanı yükle, düzenlenebilir modül olarak kaydet.</span>
                            <span className="text-amber-300 font-medium">Web &amp; Mobilde Hazır →</span>
                        </div>
                    </div>
                )}

                {activeTab === "solver" && (
                    <div className="space-y-5">
                        <div className="p-4 border-l-2 border-emerald-400 border border-slate-800 bg-[#121E36] flex items-start gap-4">
                            <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 shrink-0">
                                <Camera className="w-5 h-5" />
                            </div>
                            <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h4 className="text-sm font-semibold text-slate-100">Fotoğraftan Soru Analizi &amp; Adım Adım Çözüm</h4>
                                    <span className="text-[11px] px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-mono">
                                        Görsel Okuma
                                    </span>
                                </div>
                                <p className="text-xs text-slate-300 leading-relaxed">
                                    Kitaptan veya deneme kitapçığından çektiğin soruyu çözer, adım adım açıklar ve not olarak saklamanı sağlar.
                                </p>
                            </div>
                        </div>

                        <div className="space-y-2 p-4 border border-slate-800 bg-[#0C1425] text-xs">
                            <div className="flex items-center justify-between text-slate-300 pb-2 border-b border-slate-800">
                                <span>
                                    Örnek Soru: <strong>Türev - Fiziksel Yorum</strong>
                                </span>
                                <span className="text-emerald-400 font-mono">Çözüldü ✓</span>
                            </div>
                            <div className="text-slate-200 font-mono text-[11px] leading-relaxed pt-1">
                                1. Adım: Konum fonksiyonu s(t) = 3t² - 4t + 1 türevi alınır: v(t) = s&apos;(t) = 6t - 4
                                <br />
                                2. Adım: t = 3 anındaki anlık hız için v(3) hesaplanır: 6(3) - 4 = 14 m/s.
                            </div>
                        </div>

                        <div className="pt-3 border-t border-slate-800 text-xs text-slate-300 flex items-center justify-between">
                            <span>Çözümleri kişisel AI çözüm arşivinde sakla.</span>
                            <span className="text-emerald-300 font-medium">Kamerayla Anında Çek →</span>
                        </div>
                    </div>
                )}
            </div>

            {/* Bottom Architectural Status Bar */}
            <div className="px-5 sm:px-6 py-3 border-t border-slate-800 bg-[#0A1221] flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-sky-400 inline-block" />
                    Kartları çevirip SM-2 puanlamasını hemen deneyebilirsin
                </span>
                <span className="font-mono text-[11px] text-slate-400 hidden sm:inline">4 Soru Tipi • Çevrimdışı Senkron</span>
            </div>
        </div>
    );
}
