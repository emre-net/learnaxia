"use client"

import { useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { BookOpen, Sparkles, BrainCircuit, UploadCloud, CheckCircle2, XCircle, Plus, Minus, Settings2, Zap, ArrowRight, Target, FileText } from "lucide-react"
import { BrandLoader } from "@/components/ui/brand-loader"

import { useToast } from "@/components/ui/use-toast"
import { useTranslation } from "@/lib/i18n/i18n"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { TokenWalletCard } from "@/components/tokens/token-wallet-card"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"

interface SyllabusItem {
    order: number;
    title: string;
    overview: string;
}

export default function CreateLearningPlanPage() {
    const router = useRouter()
    const { toast } = useToast()
    const { language } = useTranslation()
    const fileInputRef = useRef<HTMLInputElement>(null)
    const [walletRefresh, setWalletRefresh] = useState(0)

    const [isLoading, setIsLoading] = useState(false)
    const [isExtracting, setIsExtracting] = useState(false)
    const [step, setStep] = useState<"input" | "generating" | "review">("input")
    const [errorMsg, setErrorMsg] = useState("")

    // Form states
    const [topic, setTopic] = useState("")
    const [goal, setGoal] = useState("")
    const [depth, setDepth] = useState<"shallow" | "standard" | "deep">("standard")
    const [sourceContent, setSourceContent] = useState("")
    const [uploadedFileName, setUploadedFileName] = useState("")

    // Generated Syllabus
    const [syllabus, setSyllabus] = useState<SyllabusItem[]>([])

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        setIsExtracting(true)
        setErrorMsg("")

        const formData = new FormData()
        formData.append("file", file)

        try {
            const res = await fetch("/api/file/extract", {
                method: "POST",
                body: formData,
            })
            const data = await res.json()
            if (!res.ok) {
                throw new Error(data.error || "Belge içeriği okunamadı.")
            }

            const extractedText = String(data.text || "").slice(0, 18000)
            setSourceContent(extractedText)
            setUploadedFileName(file.name)

            if (!topic.trim()) {
                const cleanName = file.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ").trim()
                if (cleanName.length >= 2) {
                    setTopic(cleanName)
                }
            }

            toast({
                title: "Belge Hazır",
                description: `${file.name} (${extractedText.length} karakter) müfredat kaynağı olarak eklendi.`,
            })
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Dosya işlenemedi."
            setErrorMsg(message)
            toast({ title: "Hata", description: message, variant: "destructive" })
        } finally {
            setIsExtracting(false)
            e.target.value = ""
        }
    }

    const handleGenerate = async (e: React.FormEvent) => {
        e.preventDefault()
        setErrorMsg("")

        if (!topic.trim()) {
            setErrorMsg("Lütfen öğrenmek istediğiniz konuyu girin.")
            return
        }

        setIsLoading(true)
        setStep("generating")

        try {
            const res = await fetch("/api/ai/learning-path/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    topic,
                    goal,
                    depth,
                    sourceContent: sourceContent || undefined,
                    language: language || "tr",
                })
            })

            const textResponse = await res.text();
            let data;

            try {
                data = JSON.parse(textResponse);
            } catch {
                throw new Error("Sunucu geçersiz bir format gönderdi. Lütfen tekrar deneyin.");
            }

            if (!res.ok) {
                throw new Error(data.error || "Müfredat oluşturulurken bir hata oluştu.")
            }

            if (data.syllabus) {
                setSyllabus(data.syllabus)
                setStep("review")
            } else {
                throw new Error("Yapay zeka herhangi bir müfredat döndürmedi.")
            }
        } catch (error: unknown) {
            const msg = error instanceof Error ? error.message : "Beklenmeyen bir hata oluştu."
            setErrorMsg(msg)
            setStep("input")
        } finally {
            setIsLoading(false)
            setWalletRefresh((n) => n + 1)
        }
    }

    const handleDynamicAction = async (action: string) => {
        setIsLoading(true);
        setErrorMsg("");

        let instruction = "";
        if (action === "expand") {
            instruction = "Genişlet: Mevcut müfredata daha fazla alt başlık ve detay ekle. Adım sayısını 2-3 adet artırabilirsin.";
        } else if (action === "condense") {
            instruction = "Kısalt: Müfredatı daha öz hale getir, gereksiz veya çok benzer adımları birleştir. Daha az adım olsun.";
        } else if (action === "technical") {
            instruction = "Daha Akademik: İçeriği daha bilimsel, akademik ve derinlemesine terimlerle güncelle. Tonu ciddileştir.";
        }

        try {
            const res = await fetch("/api/ai/learning-path/modify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    topic,
                    depth,
                    instruction,
                    syllabus,
                    language: language || "tr"
                })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Güncelleme başarısız.");

            if (data.syllabus) {
                setSyllabus(data.syllabus);
                toast({
                    title: "Başarılı",
                    description: "Müfredat yapay zeka tarafından güncellendi.",
                });
            }
        } catch (error: any) {
            setErrorMsg(error.message || "Müfredat güncellenirken bir hata oluştu.");
            toast({
                title: "Hata",
                description: error.message || "Güncelleme yapılamadı.",
                variant: "destructive"
            });
        } finally {
            setIsLoading(false);
            setWalletRefresh((n) => n + 1);
        }
    }

    const handleRemoveItem = (indexToRemove: number) => {
        setSyllabus((prev: SyllabusItem[]) => prev.filter((_: SyllabusItem, i: number) => i !== indexToRemove))
    }

    const handleStartJourney = async () => {
        setIsLoading(true);
        setErrorMsg("");

        try {
            const normalizedSyllabus = syllabus.map((item, idx) => ({
                order: typeof item.order === "number" ? item.order : idx + 1,
                title: String(item.title || `Adım ${idx + 1}`),
                overview: String((item as any).overview || (item as any).description || ""),
                estimatedMinutes: typeof (item as any).estimatedMinutes === "number" ? (item as any).estimatedMinutes : 5,
            }));

            const res = await fetch("/api/ai/learning-path/start", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    topic,
                    depth,
                    syllabus: normalizedSyllabus
                })
            });

            const textResponse = await res.text();
            let data;

            try {
                data = JSON.parse(textResponse);
            } catch {
                const snippet = textResponse.substring(0, 150) + "...";
                throw new Error(`Sunucu işleminizi başlatamadı. Dönen Yanıt: ${snippet}`);
            }

            if (!res.ok) {
                throw new Error(data?.error || "Öğrenme yolculuğu başlatılamadı.");
            }

            if (data?.journeyId) {
                router.push(`/dashboard/learning/j/${data.journeyId}`);
            } else {
                throw new Error("Geçersiz yanıt: Yolculuk ID'si eksik.");
            }

        } catch (error: any) {
            setErrorMsg(error.message || "Beklenmeyen bir hata oluştu.");
            setIsLoading(false);
        }
    };

    return (
        <div className="relative min-h-[calc(100vh-80px)] w-full py-10 px-4 sm:px-6 lg:px-8 flex flex-col items-center">
            <div className="relative z-10 w-full max-w-3xl flex flex-col gap-7 animate-in fade-in slide-in-from-bottom-6 duration-500">
                {/* Header Section */}
                <div className="text-center space-y-3">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20 mb-2">
                        <Sparkles className="w-4 h-4" />
                        <span className="text-xs font-semibold">Yapay Zeka Öğrenme Rotası</span>
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-100">
                        <span className="text-sky-400">Yeni Bir Şeyler</span> Öğrenin
                    </h1>
                    <p className="text-base text-zinc-400 max-w-xl mx-auto leading-relaxed">
                        Konu başlığı yazın veya belgenizi yükleyin; sizin için adım adım etkileşimli bir müfredat oluşturalım.
                    </p>
                </div>

                <TokenWalletCard compact refreshSignal={walletRefresh} />

                {errorMsg && (
                    <Alert variant="destructive" className="bg-rose-500/10 border-rose-500/30 text-rose-300 rounded-2xl">
                        <XCircle className="h-5 w-5" />
                        <AlertTitle className="font-semibold">Bir sorun oluştu</AlertTitle>
                        <AlertDescription>{errorMsg}</AlertDescription>
                    </Alert>
                )}

                {/* Main Card */}
                <Card className="rounded-3xl border border-white/[0.08] bg-[#121215] shadow-2xl overflow-hidden">
                    {step === "input" && (
                        <form onSubmit={handleGenerate}>
                            <CardContent className="p-6 sm:p-8 space-y-6">
                                <div className="space-y-2.5">
                                    <Label htmlFor="topic" className="text-sm font-semibold text-zinc-300 flex items-center gap-2">
                                        <Target className="w-4 h-4 text-sky-400" /> Neyi Öğrenmek İstiyorsunuz?
                                    </Label>
                                    <Input
                                        id="topic"
                                        value={topic}
                                        onChange={(e) => setTopic(e.target.value)}
                                        placeholder="Örn: Kuantum Fiziği, Roma İmparatorluğu Tarihi, Next.js..."
                                        required
                                        className="h-12 text-base bg-[#18181b] border-zinc-800 text-zinc-100 rounded-xl focus-visible:ring-sky-500/40 focus-visible:border-sky-400 placeholder:text-zinc-500"
                                    />
                                </div>

                                <div className="space-y-2.5">
                                    <Label htmlFor="goal" className="text-sm font-semibold text-zinc-300 flex items-center gap-2">
                                        <BookOpen className="w-4 h-4 text-indigo-400" /> Kişisel Hedefiniz Nedir?
                                    </Label>
                                    <Textarea
                                        id="goal"
                                        value={goal}
                                        onChange={(e) => setGoal(e.target.value)}
                                        placeholder="Örn: Sınav öncesi temel kavramları pekiştirmek istiyorum..."
                                        className="min-h-[96px] resize-none bg-[#18181b] border-zinc-800 text-zinc-100 rounded-xl focus-visible:ring-sky-500/40 focus-visible:border-sky-400 placeholder:text-zinc-500"
                                    />
                                </div>

                                <div className="space-y-2.5">
                                    <Label className="text-sm font-semibold text-zinc-300">Öğrenme Derinliği</Label>
                                    <Select value={depth} onValueChange={(val: "shallow" | "standard" | "deep") => setDepth(val)}>
                                        <SelectTrigger className="h-11 bg-[#18181b] border-zinc-800 text-zinc-100 rounded-xl">
                                            <SelectValue placeholder="Standart" />
                                        </SelectTrigger>
                                        <SelectContent className="bg-[#18181b] border-zinc-800 text-zinc-100 rounded-xl">
                                            <SelectItem value="shallow">⚡ Yüzeysel (Hızlı Bakış)</SelectItem>
                                            <SelectItem value="standard">📚 Standart (Dengeli)</SelectItem>
                                            <SelectItem value="deep">🔬 Derinlemesine (Kapsamlı)</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {/* Document Upload Area */}
                                <div className="pt-4 border-t border-white/[0.07]">
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept=".pdf,.txt,.docx,.pptx,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                                        onChange={handleFileUpload}
                                        disabled={isExtracting}
                                        className="hidden"
                                    />
                                    {uploadedFileName ? (
                                        <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#18181b] border border-sky-500/30">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="h-9 w-9 rounded-xl bg-sky-500/15 flex items-center justify-center shrink-0">
                                                    <FileText className="w-4.5 h-4.5 text-sky-400" />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-sm font-semibold text-zinc-100 truncate">{uploadedFileName}</p>
                                                    <p className="text-xs text-zinc-400">{sourceContent.length} karakter çıkarıldı</p>
                                                </div>
                                            </div>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="text-zinc-400 hover:text-rose-400"
                                                onClick={() => {
                                                    setUploadedFileName("")
                                                    setSourceContent("")
                                                }}
                                            >
                                                Kaldır
                                            </Button>
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            disabled={isExtracting}
                                            onClick={() => fileInputRef.current?.click()}
                                            className="w-full group border-2 border-dashed border-zinc-800 hover:border-sky-500/40 rounded-2xl p-6 bg-[#18181b]/50 hover:bg-[#18181b] transition-all text-center cursor-pointer"
                                        >
                                            {isExtracting ? (
                                                <div className="flex flex-col items-center gap-2">
                                                    <BrandLoader size="sm" />
                                                    <p className="text-sm font-medium text-zinc-300">Belge okunuyor...</p>
                                                </div>
                                            ) : (
                                                <>
                                                    <UploadCloud className="w-8 h-8 mx-auto text-zinc-500 group-hover:text-sky-400 transition-colors mb-2" />
                                                    <p className="text-sm font-medium text-zinc-200">Kaynak Belge Yükle (İsteğe Bağlı)</p>
                                                    <p className="text-xs text-zinc-500 mt-1">PDF, TXT, DOCX, PPTX desteklenir</p>
                                                </>
                                            )}
                                        </button>
                                    )}
                                </div>
                            </CardContent>
                            <div className="px-6 sm:px-8 pb-8 pt-2">
                                <Button
                                    type="submit"
                                    disabled={isLoading || isExtracting || !topic.trim()}
                                    className="w-full h-12 rounded-2xl text-base font-bold text-zinc-950 bg-sky-400 hover:bg-sky-300 transition-all"
                                >
                                    {isLoading ? (
                                        <span className="flex items-center gap-2">
                                            <BrandLoader size="sm" /> Sihir Gerçekleşiyor...
                                        </span>
                                    ) : (
                                        <span className="flex items-center gap-2">
                                            <BrainCircuit className="w-5 h-5" /> Yapay Zeka ile Müfredat Oluştur
                                        </span>
                                    )}
                                </Button>
                            </div>
                        </form>
                    )}

                    {step === "generating" && (
                        <CardContent className="p-16 flex flex-col items-center justify-center min-h-[380px] text-center">
                            <div className="w-20 h-20 bg-[#18181b] rounded-3xl flex items-center justify-center border border-white/[0.08] mb-6">
                                <BrainCircuit className="w-10 h-10 text-sky-400 animate-pulse" />
                            </div>
                            <h2 className="text-2xl font-bold text-zinc-100 mb-2">Bilgi Ağları Örülüyor...</h2>
                            <p className="text-zinc-400 max-w-sm text-sm">
                                Yapay zeka modelimiz konuya uygun öğrenme rotanı adım adım hazırlıyor. Lütfen bekleyin.
                            </p>
                        </CardContent>
                    )}

                    {step === "review" && (
                        <div>
                            <CardHeader className="p-6 sm:p-8 pb-4 border-b border-white/[0.08] bg-[#18181b]/40">
                                <div className="flex items-start gap-4">
                                    <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
                                        <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                                    </div>
                                    <div>
                                        <CardTitle className="text-2xl text-zinc-100">Müfredatınız Hazır</CardTitle>
                                        <CardDescription className="text-zinc-400 mt-1">
                                            İstediğiniz adımları düzenleyip hemen başlayabilirsiniz.
                                        </CardDescription>
                                    </div>
                                </div>
                            </CardHeader>

                            <CardContent className="p-6 sm:p-8 space-y-6">
                                {/* AI Modifiers Tool Bar */}
                                <div className="p-1 rounded-2xl bg-[#18181b] inline-flex flex-wrap gap-1 border border-white/[0.06]">
                                    <Button variant="ghost" size="sm" onClick={() => handleDynamicAction('expand')} disabled={isLoading} className="rounded-xl text-zinc-300 hover:bg-zinc-800 h-9 px-4">
                                        <Plus className="w-4 h-4 mr-2 text-sky-400" /> Genişlet
                                    </Button>
                                    <Button variant="ghost" size="sm" onClick={() => handleDynamicAction('condense')} disabled={isLoading} className="rounded-xl text-zinc-300 hover:bg-zinc-800 h-9 px-4">
                                        <Minus className="w-4 h-4 mr-2 text-rose-400" /> Kısalt
                                    </Button>
                                    <Button variant="ghost" size="sm" onClick={() => handleDynamicAction('technical')} disabled={isLoading} className="rounded-xl text-zinc-300 hover:bg-zinc-800 h-9 px-4">
                                        <Settings2 className="w-4 h-4 mr-2 text-indigo-400" /> Daha Akademik
                                    </Button>
                                </div>

                                {/* Syllabus List */}
                                <div className="relative space-y-4">
                                    {isLoading && (
                                        <div className="absolute inset-0 bg-[#09090b]/70 backdrop-blur-[2px] z-10 flex items-center justify-center rounded-2xl">
                                            <BrandLoader size="lg" />
                                        </div>
                                    )}

                                    {syllabus.map((item: SyllabusItem, idx: number) => (
                                        <div key={idx} className="group bg-[#18181b] border border-white/[0.07] p-5 rounded-2xl flex items-start justify-between gap-4 hover:border-sky-500/30 transition-colors">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-3 mb-2 flex-wrap">
                                                    <span className="text-xs font-bold bg-sky-500/15 text-sky-400 px-2.5 py-0.5 rounded-md whitespace-nowrap">
                                                        Adım {item.order || idx + 1}
                                                    </span>
                                                    <h3 className="font-bold text-base text-zinc-100 leading-tight">
                                                        {item.title}
                                                    </h3>
                                                </div>
                                                <p className="text-zinc-400 leading-relaxed text-sm">
                                                    {item.overview}
                                                </p>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-full h-8 w-8 shrink-0"
                                                onClick={() => handleRemoveItem(idx)}
                                                title="Adımı Kaldır"
                                            >
                                                <XCircle className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    ))}

                                    {syllabus.length === 0 && (
                                        <div className="p-8 text-center bg-[#18181b] rounded-2xl border border-dashed border-zinc-800">
                                            <p className="text-zinc-400 text-sm">Müfredat listesi boş görünüyor. Önceki adıma dönerek yeniden oluşturmayı deneyin.</p>
                                        </div>
                                    )}
                                </div>
                            </CardContent>

                            <CardFooter className="p-6 sm:p-8 pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row gap-3 justify-end">
                                <Button
                                    variant="outline"
                                    className="w-full sm:w-auto border-zinc-800 bg-[#18181b] text-zinc-200 hover:bg-zinc-800 h-11 rounded-xl"
                                    onClick={() => setStep("input")}
                                    disabled={isLoading}
                                >
                                    Geri Dön
                                </Button>
                                <Button
                                    className="w-full sm:w-auto px-6 h-11 rounded-xl bg-sky-400 hover:bg-sky-300 text-zinc-950 font-bold text-sm group"
                                    disabled={isLoading || syllabus.length === 0}
                                    onClick={handleStartJourney}
                                >
                                    <Zap className="w-4 h-4 mr-2 shrink-0" />
                                    <span>Maceraya Başla</span>
                                    <ArrowRight className="w-4 h-4 ml-2 shrink-0 group-hover:translate-x-1 transition-transform" />
                                </Button>
                            </CardFooter>
                        </div>
                    )}
                </Card>
            </div>
        </div>
    )
}
