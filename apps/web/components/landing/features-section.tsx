"use client";

import React from "react";
import {
    FileUp,
    BrainCircuit,
    Repeat,
    Layers,
    Camera,
    Compass,
    Activity,
    ArrowRight
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const WORKFLOW_STEPS = [
    {
        step: "01",
        accent: "border-t-sky-400",
        numColor: "text-sky-400",
        icon: FileUp,
        title: "Ders Materyalini Yükle",
        description:
            "PDF slaytları, Word dokümanları, sunumlar veya soru fotoğrafları. İstersen doğrudan sıfırdan manuel set de açabilirsin.",
        tag: "PDF • DOCX • PPTX • Görsel"
    },
    {
        step: "02",
        accent: "border-t-amber-400",
        numColor: "text-amber-400",
        icon: BrainCircuit,
        title: "Odaklı Soru & Not Seti Üret",
        description:
            "Metin tarama kritik kavramları flashcard, çoktan seçmeli, doğru-yanlış ya da boşluk doldurma modüllerine ayırır.",
        tag: "4 Soru Tipi • Hibrit Not"
    },
    {
        step: "03",
        accent: "border-t-emerald-400",
        numColor: "text-emerald-400",
        icon: Repeat,
        title: "SM-2 Aralıklı Tekrarla Çalış",
        description:
            "Algoritma zorlandığın kartları daha sık, kolay hatırladıklarını daha seyrek karşına getirir ve günlük kuyruğu hazırlar.",
        tag: "Günlük Tekrar Kuyruğu"
    }
];

const CAPABILITIES = [
    {
        icon: Layers,
        accentBorder: "border-l-sky-400",
        iconBg: "bg-sky-500/10 text-sky-300 border-sky-500/30",
        badge: "Çalışma Modülü",
        title: "Çok Boyutlu Kart Atölyesi",
        desc: "Flashcard, çoktan seçmeli, boşluk doldurma ve doğru-yanlış formatlarıyla konuya göre modül kur ve tek ekranda çalış.",
        highlight: "Flashcard • Çoktan Seçmeli • Doğru/Yanlış • Boşluk Doldurma"
    },
    {
        icon: Camera,
        accentBorder: "border-l-emerald-400",
        iconBg: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
        badge: "Görsel Zeka",
        title: "Fotoğraftan Soru Çözücü",
        desc: "Kitapta veya deneme sınavında takıldığın sorunun fotoğrafını yükle. Adım adım çözümünü gör ve üstüne kendi notunu kaydet.",
        highlight: "Kamera / Galeri • Matematik & Sözel Çözüm Arşivi"
    },
    {
        icon: Compass,
        accentBorder: "border-l-amber-400",
        iconBg: "bg-amber-500/10 text-amber-300 border-amber-500/30",
        badge: "Rehberli Öğrenme",
        title: "Kişisel Öğrenme Yolculukları",
        desc: "Öğrenmek istediğin konuyu veya belgeni seç; bölüm bölüm müfredatını oluşturup slaytlarla kaldığın yerden devam et.",
        highlight: "Müfredat Düzenleme • Bölüm Slaytları • Kaldığın Yerden Devam"
    },
    {
        icon: Activity,
        accentBorder: "border-l-indigo-400",
        iconBg: "bg-indigo-500/10 text-indigo-300 border-indigo-500/30",
        badge: "Gelişim Takibi",
        title: "Momentum & Performans Analitiği",
        desc: "Haftalık çalışma sürelerini, doğruluk oranlarını ve tier ilerlemeni gerçek veriler üzerinden izle.",
        highlight: "7 Günlük Grafik • Tier & Rozetler • Liderlik Tablosu"
    }
];

export function FeaturesSection() {
    return (
        <section id="how-it-works" className="bg-[#0F182B] relative">
            {/* Band 1: 3-Step Architectural Divided Grid */}
            <div className="border-b border-slate-800 py-16 md:py-24">
                <div className="container mx-auto px-4 md:px-6 max-w-6xl">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
                        <div>
                            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-slate-50 tracking-tight">
                                Üç adımda düzenli çalışma akışı
                            </h2>
                            <p className="mt-2.5 text-slate-300 text-sm sm:text-base max-w-2xl">
                                Kaynağı yüklemekten günlük tekrara kadar aynı çalışma alanı içinde ilerleyin.
                            </p>
                        </div>
                        <span className="text-xs font-mono text-sky-400 shrink-0">
                            01 — 03 SÜREÇ
                        </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 border border-slate-800 divide-y md:divide-y-0 md:divide-x divide-slate-800 bg-[#0B1323]">
                        {WORKFLOW_STEPS.map((step, idx) => (
                            <div
                                key={idx}
                                className={`p-6 sm:p-8 border-t-2 ${step.accent} flex flex-col justify-between`}
                            >
                                <div>
                                    <div className="flex items-center justify-between mb-6">
                                        <span className={`font-mono text-sm font-bold ${step.numColor}`}>
                                            {step.step}
                                        </span>
                                        <step.icon className="w-5 h-5 text-slate-300" />
                                    </div>
                                    <h4 className="text-lg font-bold text-slate-100 mb-2">
                                        {step.title}
                                    </h4>
                                    <p className="text-sm text-slate-300 leading-relaxed">
                                        {step.description}
                                    </p>
                                </div>
                                <div className="mt-6 pt-4 border-t border-slate-800 text-xs font-mono text-slate-400">
                                    {step.tag}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Band 2: Platform Capabilities (Flushed 2x2 Matrix, #features with 4 h3) */}
            <div className="bg-[#0B1220] border-b border-slate-800 py-16 md:py-24">
                <div id="features" className="container mx-auto px-4 md:px-6 max-w-6xl">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 pb-6 border-b border-slate-800">
                        <div>
                            <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-50 tracking-tight">
                                Platform Yetenekleri
                            </h2>
                            <p className="mt-2 text-slate-300 text-sm sm:text-base max-w-xl">
                                Not alma, modül üretimi, kamera soru çözümü ve aralıklı tekrar tek hesapta senkronize çalışır.
                            </p>
                        </div>
                        <Link
                            href="/pricing"
                            className="text-xs font-mono text-sky-400 hover:text-sky-300 border-b border-sky-400/40 pb-1 w-fit shrink-0"
                        >
                            AI Jeton Modeli &amp; Ücretsiz Erişim →
                        </Link>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 border border-slate-800 bg-[#0E172A]">
                        {CAPABILITIES.map((cap, idx) => (
                            <div
                                key={idx}
                                className={`p-7 sm:p-8 border-slate-800 ${
                                    idx % 2 === 0 ? "md:border-r" : ""
                                } ${idx < 2 ? "border-b" : idx === 2 ? "border-b md:border-b-0" : ""} border-l-2 ${
                                    cap.accentBorder
                                } flex flex-col justify-between hover:bg-[#121D34] transition-colors`}
                            >
                                <div>
                                    <div className="flex items-center gap-3 mb-4">
                                        <div className={`w-9 h-9 border flex items-center justify-center ${cap.iconBg}`}>
                                            <cap.icon className="w-4 h-4" />
                                        </div>
                                        <span className="text-xs font-mono text-slate-400">
                                            {cap.badge}
                                        </span>
                                    </div>
                                    <h3 className="text-xl font-bold text-slate-100 mb-2">
                                        {cap.title}
                                    </h3>
                                    <p className="text-sm text-slate-300 leading-relaxed">
                                        {cap.desc}
                                    </p>
                                </div>
                                <div className="mt-6 pt-4 border-t border-slate-800/80 text-xs font-mono text-slate-400">
                                    {cap.highlight}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Band 3: Methodology Split Section & Clean Final Callout */}
            <div id="methodology" className="bg-[#111C33] py-16 md:py-24">
                <div className="container mx-auto px-4 md:px-6 max-w-6xl space-y-14">
                    <div className="grid grid-cols-1 lg:grid-cols-12 border border-slate-700/80 bg-[#0C1425]">
                        <div className="lg:col-span-7 p-7 sm:p-10 border-b lg:border-b-0 lg:border-r border-slate-800">
                            <span className="text-xs font-mono text-emerald-400">
                                Aralıklı Tekrar (SM-2)
                            </span>
                            <h2 className="mt-3 text-2xl sm:text-3xl font-extrabold text-slate-50 tracking-tight">
                                Neden geleneksel okuma çabuk unutulur da aralıklı tekrar kalır?
                            </h2>
                            <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
                                Ebbinghaus unutma eğrisi araştırmalarına göre pasif okunan bilginin büyük kısmı ilk 24 saat içinde silinir.
                                Learnaxia&apos;daki SM-2 motoru her cevabın zorluğuna göre kolaylık katsayısını günceller ve bir sonraki tekrarı tam hatırlama eşiğine yerleştirir.
                            </p>
                        </div>

                        <div className="lg:col-span-5 grid grid-rows-3 divide-y divide-slate-800 text-sm">
                            <div className="p-6 flex items-center justify-between gap-4">
                                <span className="text-slate-300">Tekrar 1 / Zor 2 / İyi 4 / Kolay 5</span>
                                <span className="font-mono text-xs text-sky-400 shrink-0">4 Düzey Puan</span>
                            </div>
                            <div className="p-6 flex items-center justify-between gap-4">
                                <span className="text-slate-300">Web + Android kuyruk eşitleme</span>
                                <span className="font-mono text-xs text-emerald-400 shrink-0">Çevrimdışı Hazır</span>
                            </div>
                            <div className="p-6 flex items-center justify-between gap-4">
                                <span className="text-slate-300">Manuel setler, notlar ve tekrar</span>
                                <span className="font-mono text-xs text-amber-300 shrink-0">%100 Ücretsiz</span>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 border border-slate-700/80 bg-[#0D172B] p-7 sm:p-10">
                        <div className="space-y-1.5">
                            <h2 className="text-xl sm:text-2xl font-bold text-slate-50">
                                İlk çalışma setini birkaç dakikada oluştur.
                            </h2>
                            <p className="text-slate-300 text-sm">
                                Hesabını aç, belgeni yükle veya kendi kartlarını hemen yaz.
                            </p>
                        </div>
                        <Button
                            size="lg"
                            className="h-11 px-7 text-sm font-semibold bg-sky-400 hover:bg-sky-300 text-slate-950 rounded-[2px] transition-colors w-fit shrink-0"
                            asChild
                        >
                            <Link href="/login?tab=register">
                                Ücretsiz Kaydolun <ArrowRight className="ml-2 h-4 w-4" />
                            </Link>
                        </Button>
                    </div>
                </div>
            </div>
        </section>
    );
}
