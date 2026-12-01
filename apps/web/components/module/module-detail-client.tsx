"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { getStudyDictionary } from "@/lib/i18n/dictionaries";
import { useSettingsStore } from "@/stores/settings-store";
import { Card } from "@/components/ui/card";
import { ChevronLeft, Play, Plus, Edit, MoreVertical, Layers, ArrowRight, Copy, RotateCw, Clock, Bookmark, Sparkles, AlertTriangle, CheckSquare } from "lucide-react";
import { useRouter } from "next/navigation";
import { ItemEditorSheet } from "@/components/create/item-editor-sheet";
import { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useToast } from "@/components/ui/use-toast";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Trash2 } from "lucide-react";
import { resolveTrueFalseAnswer } from "@learnaxia/shared";

import { TypeIcon } from "@/components/shared/type-icon";
import { VisibilityBadge } from "@/components/shared/visibility-badge";

type ModuleDetail = {
    id: string;
    title: string;
    description: string | null;
    type: 'FLASHCARD' | 'MC' | 'GAP' | 'TRUE_FALSE';
    status: string;
    visibility: string;
    isForkable: boolean;
    isInLibrary: boolean;
    ownerId: string;
    owner: { handle: string | null; name: string | null; image: string | null };
    sourceModule?: { id: string; title: string; owner: { handle: string | null; name: string | null } } | null;
    items: any[];
    createdAt: string;
};

export function ModuleDetailClient({ moduleId }: { moduleId: string }) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const { toast } = useToast();
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<any>(null);

    const { data: module, isLoading, error, refetch } = useQuery<ModuleDetail>({
        queryKey: ['module', moduleId],
        queryFn: async () => {
            const res = await fetch(`/api/modules/${moduleId}`);
            if (!res.ok) {
                if (res.status === 404) throw new Error("Module not found");
                throw new Error("Failed to fetch module");
            }
            return res.json();
        }
    });

    const { data: session } = useSession();
    const [isSavingLibrary, setIsSavingLibrary] = useState(false);
    const [isForking, setIsForking] = useState(false);
    const [isDeletingModule, setIsDeletingModule] = useState(false);

    const isOwner = session?.user?.id === module?.ownerId;
    const canSave = !isOwner && !module?.isInLibrary;

    const handleSaveToLibrary = async () => {
        if (!session) return;
        setIsSavingLibrary(true);
        try {
            const res = await fetch(`/api/modules/${moduleId}/save`, {
                method: 'POST',
            });

            if (!res.ok) throw new Error("Kütüphaneye ekleme başarısız");

            queryClient.invalidateQueries({ queryKey: ['library-modules'] });
            toast({
                title: "Başarılı",
                description: "Modül kütüphanenize eklendi!",
            });
            await refetch();
        } catch (error) {
            console.error(error);
            toast({
                title: "Hata",
                description: "Modül kütüphaneye eklenirken bir hata oluştu.",
                variant: "destructive",
            });
        } finally {
            setIsSavingLibrary(false);
        }
    };

    const handleForkModule = async () => {
        if (!session || isOwner) return;
        setIsForking(true);
        try {
            const res = await fetch(`/api/modules/${moduleId}/fork`, {
                method: 'POST',
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Modül kopyalanamadı");

            queryClient.invalidateQueries({ queryKey: ['library-modules'] });
            toast({
                title: "Modül Kopyalandı",
                description: "Kendi düzenlenebilir kopyanız kitaplığınıza eklendi.",
            });
            router.push(`/dashboard/modules/${data.id}`);
        } catch (error) {
            toast({
                title: "Hata",
                description: error instanceof Error ? error.message : "Modül kopyalanamadı.",
                variant: "destructive",
            });
        } finally {
            setIsForking(false);
        }
    };

    const handleDeleteModule = async () => {
        if (!isOwner || isDeletingModule) return;
        if (!confirm("Bu modülü arşivleyip kitaplığınızdan kaldırmak istediğinize emin misiniz?")) return;
        setIsDeletingModule(true);
        try {
            const res = await fetch(`/api/modules/${moduleId}`, { method: 'DELETE' });
            if (!res.ok) throw new Error("Modül silinemedi");
            await queryClient.invalidateQueries({ queryKey: ['library-modules'] });
            toast({ title: "Başarılı", description: "Modül kaldırıldı." });
            router.push('/dashboard/library');
        } catch (error) {
            toast({
                title: "Hata",
                description: error instanceof Error ? error.message : "Modül silinemedi.",
                variant: "destructive",
            });
            setIsDeletingModule(false);
        }
    };

    const handleSaveItem = async (item: any) => {
        try {
            let method = 'POST';
            let endpoint = `/api/modules/${moduleId}/items`;

            if (editingItem) {
                method = 'PATCH';
                endpoint = `/api/modules/${moduleId}/items/${item.id}`;
            }

            const res = await fetch(endpoint, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(item)
            });

            if (!res.ok) throw new Error("Failed to save item");

            const savedItem = await res.json();

            if (savedItem._meta?.forkedModuleId) {
                toast({ title: "Başarılı", description: "Modül fork edildi ve değişiklik uygulandı!" });
                router.push(`/dashboard/modules/${savedItem._meta.forkedModuleId}`);
                return;
            }

            await refetch();
            setIsSheetOpen(false);
            setEditingItem(null);
            toast({ title: "Başarılı", description: "Öğe güncellendi" });
        } catch (err) {
            console.error(err);
            toast({ title: "Hata", description: "Öğe eklenemedi", variant: "destructive" });
        }
    };

    const handleDeleteItem = async (itemId: string) => {
        if (!confirm("Bu öğeyi silmek istediğinize emin misiniz?")) return;

        try {
            const res = await fetch(`/api/modules/${moduleId}/items/${itemId}`, {
                method: 'DELETE'
            });

            if (!res.ok) throw new Error("Failed to delete item");

            const result = await res.json();

            if (result.forkedModuleId) {
                toast({ title: "Başarılı", description: "Modül fork edildi ve öğe silindi!" });
                router.push(`/dashboard/modules/${result.forkedModuleId}`);
                return;
            }

            await refetch();
            toast({ title: "Başarılı", description: "Öğe silindi" });
        } catch (err) {
            console.error(err);
            toast({ title: "Hata", description: "Öğe silinemedi", variant: "destructive" });
        }
    };

    if (isLoading) return <ModuleDetailSkeleton />;
    if (error) return <div className="p-8 text-center text-red-500">Error loading module: {error.message}</div>;
    if (!module) return <div className="p-8 text-center">Module not found</div>;

    return (
        <div className="max-w-5xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-10">
            {/* Header section with back navigation */}
            <div className="flex flex-col gap-6">
                <Button variant="ghost" className="w-fit -ml-4 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl" asChild>
                    <Link href="/dashboard/library">
                        <ChevronLeft className="mr-2 h-4 w-4" /> Kitaplığa Dön
                    </Link>
                </Button>

                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 p-1">
                    <div className="flex items-start gap-5">
                        <TypeIcon type={module.type} size="lg" className="mt-1 shadow-indigo-100 dark:shadow-none" />
                        <div className="space-y-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <VisibilityBadge visibility={module.status === 'DRAFT' ? 'DRAFT' : module.visibility} />
                                {module.isInLibrary && !isOwner && (
                                    <Badge variant="secondary" className="bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-900/10 dark:text-cyan-400 dark:border-cyan-900/20 font-bold uppercase text-[10px] tracking-wider px-2.5 py-1 rounded-full">
                                        Kütüphanenizde
                                    </Badge>
                                )}
                                {isOwner && (
                                    <Badge variant="default" className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-0 font-bold uppercase text-[10px] tracking-wider px-2.5 py-1 rounded-full shadow-sm">
                                        Sahibi Sizsiniz
                                    </Badge>
                                )}
                            </div>
                            <h1 className="text-2xl md:text-3xl lg:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white leading-tight">
                                {module.title}
                            </h1>
                            <p className="text-zinc-600 dark:text-zinc-400 text-lg max-w-2xl leading-relaxed">
                                {module.description || "Bu modül için bir açıklama girilmemiş."}
                            </p>

                            <div className="flex flex-wrap items-center gap-y-2 gap-x-6 text-sm font-semibold text-zinc-500/80 pt-2">
                                <span className="flex items-center gap-2">
                                    <div className="h-6 w-6 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                                        <Edit className="h-3 w-3" />
                                    </div>
                                    @{module.owner.handle || "kullanıcı"}
                                </span>
                                {module.sourceModule && (
                                    <span className="flex items-center gap-2 text-zinc-400">
                                        <Copy className="h-3.5 w-3.5" />
                                        Kaynak: @{module.sourceModule.owner.handle}
                                    </span>
                                )}
                                <span className="flex items-center gap-2">
                                    <div className="h-6 w-6 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                                        <Layers className="h-3 w-3" />
                                    </div>
                                    {module.items.length} öğe
                                </span>
                                <span className="flex items-center gap-2">
                                    <div className="h-6 w-6 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                                        <Clock className="h-3 w-3" />
                                    </div>
                                    {new Date(module.createdAt).toLocaleDateString("tr-TR")}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-6 lg:pt-0">
                        {canSave && (
                            <Button variant="secondary" onClick={handleSaveToLibrary} disabled={isSavingLibrary} className="h-11 md:h-12 px-5 rounded-2xl font-bold bg-zinc-800 hover:bg-zinc-700 text-zinc-100 transition-all active:scale-95 shadow-sm">
                                {isSavingLibrary ? <RotateCw className="mr-2 h-4 w-4 animate-spin" /> : <Bookmark className="mr-2 h-4 w-4" />}
                                Kitaplığa Ekle
                            </Button>
                        )}

                        {!isOwner && module.isForkable && (
                            <Button variant="outline" onClick={handleForkModule} disabled={isForking} className="h-11 md:h-12 px-5 rounded-2xl font-bold border-zinc-700 hover:bg-white/5 transition-all">
                                {isForking ? <RotateCw className="mr-2 h-4 w-4 animate-spin" /> : <Copy className="mr-2 h-4 w-4" />}
                                Özelleştir
                            </Button>
                        )}

                        {isOwner && (
                            <>
                                <Button variant="outline" onClick={() => {
                                    setEditingItem(null);
                                    setIsSheetOpen(true);
                                }} className="h-11 md:h-12 px-5 rounded-2xl font-bold border-2 hover:bg-white/5 transition-all shadow-sm">
                                    <Plus className="mr-2 h-4 w-4" /> Öğe Ekle
                                </Button>

                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="outline" size="icon" className="h-11 w-11 md:h-12 md:w-12 rounded-2xl border-zinc-700 hover:bg-white/5" aria-label="Modül işlemleri">
                                            <MoreVertical className="h-5 w-5" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-48 bg-[#18181b] border-zinc-800 text-zinc-100">
                                        <DropdownMenuItem asChild>
                                            <Link href={`/dashboard/create/manual?edit=${module.id}`} className="cursor-pointer">
                                                <Edit className="mr-2 h-4 w-4" /> Modülü Düzenle
                                            </Link>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                            onClick={handleDeleteModule}
                                            disabled={isDeletingModule}
                                            className="text-rose-400 focus:text-rose-300 cursor-pointer"
                                        >
                                            <Trash2 className="mr-2 h-4 w-4" /> Modülü Sil
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </>
                        )}

                        <div className="flex items-center gap-1.5 flex-1 sm:flex-none">
                            <Button size="lg" className="h-11 md:h-12 px-6 md:px-7 rounded-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-xl shadow-blue-500/20 transition-all active:scale-95 flex-1 sm:flex-none justify-center" asChild>
                                <Link href={`/study/${module.id}`}>
                                    <Play className="mr-2 h-5 w-5 fill-current" /> Çalışmaya Başla
                                </Link>
                            </Button>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="outline" size="icon" className="h-11 w-11 md:h-12 md:w-12 rounded-2xl border-zinc-700 bg-[#18181b] hover:bg-zinc-800" title="Çalışma Modları">
                                        <Sparkles className="h-4 w-4 text-sky-400" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-52 bg-[#18181b] border-zinc-800 text-zinc-100">
                                    <DropdownMenuItem asChild>
                                        <Link href={`/study/${module.id}?mode=SM2`} className="cursor-pointer">
                                            <Clock className="mr-2 h-4 w-4 text-sky-400" /> SM-2 Tekrar Modu
                                        </Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem asChild>
                                        <Link href={`/study/${module.id}?mode=QUIZ`} className="cursor-pointer">
                                            <CheckSquare className="mr-2 h-4 w-4 text-purple-400" /> Quiz / Test Modu
                                        </Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem asChild>
                                        <Link href={`/study/${module.id}?mode=WRONG_ONLY`} className="cursor-pointer">
                                            <AlertTriangle className="mr-2 h-4 w-4 text-amber-400" /> Sadece Yanlışlarım
                                        </Link>
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    </div>
                </div>
            </div>

            {/* Content Divider */}
            <div className="h-px bg-zinc-200/60 dark:bg-zinc-800/60" />

            {/* Items List */}
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-bold flex items-center gap-3 text-zinc-800 dark:text-zinc-100">
                        <div className="h-8 w-8 rounded-lg bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center">
                            <Layers className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                        </div>
                        Modül İçeriği
                    </h2>
                </div>

                {module.items.length === 0 ? (
                    <Card className="p-16 flex flex-col items-center justify-center text-center border-2 border-dashed border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 rounded-3xl">
                        <div className="h-20 w-20 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mb-6 shadow-inner">
                            <Layers className="h-10 w-10 text-zinc-400" />
                        </div>
                        <h3 className="text-xl font-bold text-zinc-800 dark:text-zinc-100 mb-2">Bu modül henüz boş</h3>
                        <p className="text-zinc-500 max-w-xs mb-8">Öğrenmeye başlamak için ilk öğenizi ekleyerek içeriği oluşturun.</p>
                        {isOwner && (
                            <Button onClick={() => {
                                setEditingItem(null);
                                setIsSheetOpen(true);
                            }} size="lg" className="rounded-2xl px-8 font-bold">
                                İlk Öğeyi Ekle
                            </Button>
                        )}
                    </Card>
                ) : (
                    <div className="grid gap-4">
                        {module.items.map((item, index) => (
                            <Card key={item.id} className="p-4 sm:p-5 flex flex-col sm:flex-row items-start gap-4 hover:border-indigo-400/50 dark:hover:border-indigo-500/40 hover:shadow-xl hover:shadow-indigo-500/5 transition-all duration-300 group rounded-2xl border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50">
                                <div className="flex items-center justify-between w-full sm:w-auto">
                                    <div className="bg-zinc-100 dark:bg-zinc-800 h-10 w-10 rounded-xl flex items-center justify-center font-bold text-zinc-500 dark:text-zinc-400 shrink-0 shadow-sm border border-zinc-200/50 dark:border-zinc-700/50">
                                        {index + 1}
                                    </div>
                                    <div className="flex sm:hidden items-center gap-1">
                                        {(isOwner || module.isForkable) && (
                                            <>
                                                <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl hover:bg-indigo-50 hover:text-indigo-600 text-zinc-500" onClick={() => {
                                                    setEditingItem(item);
                                                    setIsSheetOpen(true);
                                                }}>
                                                    <Edit className="h-4 w-4" />
                                                </Button>
                                                {isOwner && (
                                                    <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl hover:bg-rose-50 hover:text-rose-600 text-zinc-500" onClick={() => handleDeleteItem(item.id)}>
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>
                                <div className="flex-1 min-w-0 w-full py-1 space-y-2">
                                    {(() => {
                                        const thumb = item.content?.image || item.content?.imageUrl;
                                        return thumb && (thumb.startsWith("http") || thumb.startsWith("data:image/")) ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={thumb} alt="Kart görseli" className="max-h-36 rounded-xl border border-zinc-800 object-contain" />
                                        ) : null;
                                    })()}
                                    <h4 className="font-bold text-lg sm:text-xl text-zinc-900 dark:text-zinc-100 leading-snug break-words">
                                        {item.content?.question || item.content?.front || item.content?.statement || item.content?.text || "Başlıksız Öğe"}
                                    </h4>
                                    <div className="flex items-center gap-3 text-zinc-500 dark:text-zinc-400 font-medium bg-zinc-50 dark:bg-zinc-800/30 w-full sm:w-fit px-3 py-2 sm:py-1.5 rounded-xl border border-zinc-100 dark:border-zinc-800 break-words">
                                        <ArrowRight className="h-4 w-4 text-sky-400 shrink-0" />
                                        <span className="line-clamp-2 sm:line-clamp-1 break-words">
                                            {item.type === 'TRUE_FALSE'
                                                ? (resolveTrueFalseAnswer(item.content || {}) ? 'Doğru' : 'Yanlış')
                                                : item.type === 'GAP'
                                                ? ((Array.isArray(item.content?.answers) && item.content.answers.length > 0) ? item.content.answers.join(', ') : (item.content?.answer || 'Boşluk'))
                                                : (item.content?.answer || item.content?.correctAnswer || item.content?.back || (item.type === 'MC' ? 'Seçenekler' : 'İçerik'))}
                                        </span>
                                    </div>
                                </div>
                                <div className="hidden sm:flex opacity-100 lg:opacity-0 group-hover:opacity-100 transition-all items-center gap-2 pl-4">
                                    {(isOwner || module.isForkable) && (
                                        <>
                                            <Button variant="ghost" size="icon" className="h-9 w-9 md:h-10 md:w-10 rounded-xl hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-900/20 text-zinc-400" onClick={() => {
                                                setEditingItem(item);
                                                setIsSheetOpen(true);
                                            }}>
                                                <Edit className="h-5 w-5" />
                                            </Button>
                                            {isOwner && (
                                                <Button variant="ghost" size="icon" className="h-9 w-9 md:h-10 md:w-10 rounded-xl hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/20 text-zinc-400" onClick={() => handleDeleteItem(item.id)}>
                                                    <Trash2 className="h-5 w-5" />
                                                </Button>
                                            )}
                                        </>
                                    )}
                                </div>
                            </Card>
                        ))}
                    </div>
                )}
            </div>

            <ItemEditorSheet
                open={isSheetOpen}
                onOpenChange={setIsSheetOpen}
                onSave={handleSaveItem}
                type={module.type}
                initialData={editingItem}
            />
        </div>
    );
}

function ModuleDetailSkeleton() {
    return (
        <div className="max-w-5xl mx-auto py-12 px-4 space-y-12">
            <div className="space-y-6">
                <Skeleton className="h-10 w-32 rounded-xl" />
                <div className="flex gap-6">
                    <Skeleton className="h-14 w-14 rounded-2xl" />
                    <div className="flex-1 space-y-4">
                        <Skeleton className="h-12 w-1/2 rounded-xl" />
                        <Skeleton className="h-6 w-3/4 rounded-lg" />
                    </div>
                </div>
            </div>
            <div className="space-y-4">
                <Skeleton className="h-28 w-full rounded-2xl" />
                <Skeleton className="h-28 w-full rounded-2xl" />
                <Skeleton className="h-28 w-full rounded-2xl" />
            </div>
        </div>
    );
}
