"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Layers, Play, BookOpen, Clock, ChevronLeft, Bookmark, Pencil, Trash2, Plus, Check, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ModuleCard } from "@/components/module/module-card";
import { useState } from "react";
import { useToast } from "@/components/ui/use-toast";
import { CATEGORIES, MAIN_CATEGORIES } from "@learnaxia/shared";

export function CollectionDetailClient({ collection }: { collection: any }) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const { toast } = useToast();
    const [isSaving, setIsSaving] = useState(false);
    const [isSaved, setIsSaved] = useState<boolean>(Boolean(collection?.isSaved));

    // Owner controls state
    const [editOpen, setEditOpen] = useState(false);
    const [modulesOpen, setModulesOpen] = useState(false);
    const [editTitle, setEditTitle] = useState<string>(collection?.title || "");
    const [editDescription, setEditDescription] = useState<string>(collection?.description || "");
    const [editVisibility, setEditVisibility] = useState<"PUBLIC" | "PRIVATE">(
        collection?.visibility === "PUBLIC" ? "PUBLIC" : "PRIVATE"
    );
    const [editCategory, setEditCategory] = useState<string>(collection?.category || "");
    const [editSubCategory, setEditSubCategory] = useState<string>(collection?.subCategory || "");
    const [submittingEdit, setSubmittingEdit] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const [availableModules, setAvailableModules] = useState<any[]>([]);
    const [loadingModules, setLoadingModules] = useState(false);
    const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>(
        (collection?.modules || []).map((m: any) => m.id)
    );
    const [savingModules, setSavingModules] = useState(false);

    const handleStudyAll = () => {
        if (!collection.modules || collection.modules.length === 0) {
            toast({
                title: "Uyarı",
                description: "Bu koleksiyonda henüz çalışılacak modül bulunmuyor.",
                variant: "destructive"
            });
            return;
        }
        router.push(`/study/daily?collectionId=${collection.id}`);
    };

    const handleSaveMetadata = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editTitle.trim() || editTitle.trim().length < 3) {
            toast({ title: "Hata", description: "Başlık en az 3 karakter olmalıdır.", variant: "destructive" });
            return;
        }
        if (editVisibility === "PUBLIC" && (!editCategory || !editSubCategory)) {
            toast({ title: "Hata", description: "Herkese açık koleksiyonlar için kategori ve alt kategori zorunludur.", variant: "destructive" });
            return;
        }

        setSubmittingEdit(true);
        try {
            const res = await fetch(`/api/collections/${collection.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: editTitle.trim(),
                    description: editDescription.trim(),
                    visibility: editVisibility,
                    isPublic: editVisibility === "PUBLIC",
                    category: editCategory || undefined,
                    subCategory: editSubCategory || undefined,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || "Koleksiyon güncellenemedi.");

            await queryClient.invalidateQueries({ queryKey: ["library-collections"] });
            setEditOpen(false);
            toast({ title: "Başarılı", description: "Koleksiyon güncellendi." });
            router.refresh();
        } catch (err) {
            toast({
                title: "Hata",
                description: err instanceof Error ? err.message : "Koleksiyon güncellenemedi.",
                variant: "destructive",
            });
        } finally {
            setSubmittingEdit(false);
        }
    };

    const handleOpenModulesModal = async () => {
        setSelectedModuleIds((collection?.modules || []).map((m: any) => m.id));
        setModulesOpen(true);
        setLoadingModules(true);
        try {
            const res = await fetch("/api/modules?scope=library&limit=100");
            const data = await res.json().catch(() => ({}));
            setAvailableModules(data.items || []);
        } catch {
            setAvailableModules([]);
        } finally {
            setLoadingModules(false);
        }
    };

    const handleSaveModules = async () => {
        setSavingModules(true);
        try {
            const res = await fetch(`/api/collections/${collection.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ moduleIds: selectedModuleIds }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || "Modül listesi güncellenemedi.");

            await queryClient.invalidateQueries({ queryKey: ["library-collections"] });
            setModulesOpen(false);
            toast({ title: "Başarılı", description: "Koleksiyon modülleri güncellendi." });
            router.refresh();
        } catch (err) {
            toast({
                title: "Hata",
                description: err instanceof Error ? err.message : "Modüller güncellenemedi.",
                variant: "destructive",
            });
        } finally {
            setSavingModules(false);
        }
    };

    const handleDeleteCollection = async () => {
        if (!collection?.isOwner || deleting) return;
        if (!confirm("Bu koleksiyonu kalıcı olarak silmek istediğinize emin misiniz?")) return;
        setDeleting(true);
        try {
            const res = await fetch(`/api/collections/${collection.id}`, { method: "DELETE" });
            if (!res.ok) throw new Error("Koleksiyon silinemedi.");
            await queryClient.invalidateQueries({ queryKey: ["library-collections"] });
            toast({ title: "Başarılı", description: "Koleksiyon silindi." });
            router.push("/dashboard/library?tab=collections");
        } catch (err) {
            toast({
                title: "Hata",
                description: err instanceof Error ? err.message : "Koleksiyon silinemedi.",
                variant: "destructive",
            });
            setDeleting(false);
        }
    };

    const handleToggleSave = async () => {
        if (isSaving) return;
        setIsSaving(true);
        try {
            const method = isSaved ? 'DELETE' : 'POST';
            const res = await fetch(`/api/collections/${collection.id}/save`, { method });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.error || "İşlem gerçekleştirilemedi.");
            }
            const nextSaved = !isSaved;
            setIsSaved(nextSaved);
            toast({
                title: "Başarılı",
                description: nextSaved ? "Koleksiyon kitaplığına kaydedildi." : "Koleksiyon kitaplığından kaldırıldı."
            });
            router.refresh();
        } catch (error) {
            toast({
                title: "Hata",
                description: error instanceof Error ? error.message : "İşlem gerçekleştirilemedi.",
                variant: "destructive"
            });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-8 pb-10">
            {/* Header / Breadcrumb */}
            <div className="flex flex-col gap-4">
                <Link href="/dashboard/discover" className="flex items-center text-sm text-zinc-400 hover:text-sky-400 w-fit transition-colors">
                    <ChevronLeft className="mr-1 h-4 w-4" />
                    Keşfet'e Geri Dön
                </Link>

                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 bg-[#121215] border border-white/[0.08] rounded-2xl p-6 md:p-8 text-[#f4f4f5]">
                    <div className="space-y-4 flex-1">
                        <div className="flex items-center gap-2">
                            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                                <Layers className="h-6 w-6" />
                            </div>
                            <Badge variant="outline" className="text-[10px] h-5 uppercase tracking-wider font-bold">Koleksiyon</Badge>
                            {collection.category && <Badge variant="secondary" className="text-[10px] h-5 capitalize">{collection.category}</Badge>}
                        </div>

                        <div className="space-y-1">
                            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">{collection.title}</h1>
                            <p className="text-muted-foreground text-lg max-w-2xl">{collection.description || "Bu koleksiyon için henüz bir açıklama girilmemiş."}</p>
                        </div>

                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                            <div className="flex items-center gap-1.5">
                                <BookOpen className="h-4 w-4" />
                                <span>{collection.modules?.length || 0} Modül</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Clock className="h-4 w-4" />
                                <span>{new Date(collection.createdAt).toLocaleDateString('tr-TR')}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Badge variant="outline" className="p-0 font-normal border-none">@{collection.owner?.handle || "learnaxia"}</Badge>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-3 shrink-0">
                        {collection.isOwner && (
                            <>
                                <Button
                                    variant="outline"
                                    size="lg"
                                    className="h-12 px-4 rounded-xl border-white/[0.1] bg-[#18181b] text-[#f4f4f5] hover:bg-zinc-800"
                                    onClick={handleOpenModulesModal}
                                >
                                    <Plus className="mr-1.5 h-4 w-4" />
                                    Modül Yönet
                                </Button>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    className="h-12 w-12 rounded-xl border-white/[0.1] bg-[#18181b] text-[#f4f4f5] hover:bg-zinc-800"
                                    onClick={() => setEditOpen(true)}
                                    aria-label="Koleksiyonu düzenle"
                                >
                                    <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    className="h-12 w-12 rounded-xl border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"
                                    onClick={handleDeleteCollection}
                                    disabled={deleting}
                                    aria-label="Koleksiyonu sil"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </>
                        )}
                        {!collection.isOwner && (
                            <Button
                                variant={isSaved ? "secondary" : "outline"}
                                size="lg"
                                className="h-12 px-6 rounded-xl border-white/[0.1] bg-[#18181b] text-[#f4f4f5] hover:bg-zinc-800 transition-all"
                                onClick={handleToggleSave}
                                disabled={isSaving}
                            >
                                <Bookmark className={`mr-2 h-5 w-5 ${isSaved ? "fill-sky-400 text-sky-400" : ""}`} />
                                {isSaved ? "Kitaplıkta Kayıtlı" : "Kitaplığa Kaydet"}
                            </Button>
                        )}
                        <Button 
                            size="lg" 
                            className="h-12 px-8 rounded-xl shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all font-bold"
                            onClick={handleStudyAll}
                            disabled={!collection.modules || collection.modules.length === 0}
                        >
                            <Play className="mr-2 h-5 w-5 fill-current" />
                            Hepsini Çalış
                        </Button>
                    </div>
                </div>
            </div>

            {/* Modules Grid */}
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-bold tracking-tight">Koleksiyon İçeriği</h2>
                </div>

                {(!collection.modules || collection.modules.length === 0) ? (
                    <Card className="p-10 text-center bg-[#121215] border-dashed border-zinc-800 text-zinc-400 rounded-2xl">
                        Bu koleksiyonda henüz modül yok.
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-6">
                        {collection.modules?.map((module: any) => (
                            <ModuleCard key={module.id} module={module} viewMode="grid" />
                        ))}
                    </div>
                )}
            </div>

            {/* Edit Metadata Dialog */}
            <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogContent className="bg-[#121215] border-zinc-800 text-zinc-100 sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Koleksiyonu Düzenle</DialogTitle>
                        <DialogDescription className="text-zinc-400">
                            Başlık, açıklama ve görünürlük ayarlarını güncelleyin.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSaveMetadata} className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-xs font-semibold text-zinc-400">Başlık</label>
                            <Input
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                className="bg-[#18181b] border-zinc-800"
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-semibold text-zinc-400">Açıklama</label>
                            <Textarea
                                value={editDescription}
                                onChange={(e) => setEditDescription(e.target.value)}
                                className="bg-[#18181b] border-zinc-800 min-h-[80px]"
                            />
                        </div>
                        <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-[#18181b] p-3">
                            <div>
                                <div className="text-sm font-semibold">Herkese Açık (Public)</div>
                                <div className="text-xs text-zinc-400">Keşfet sayfasında yayınlansın</div>
                            </div>
                            <Switch
                                checked={editVisibility === "PUBLIC"}
                                onCheckedChange={(c) => setEditVisibility(c ? "PUBLIC" : "PRIVATE")}
                            />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-zinc-400">Kategori</label>
                                <Select
                                    value={editCategory}
                                    onValueChange={(val) => {
                                        setEditCategory(val);
                                        setEditSubCategory("");
                                    }}
                                >
                                    <SelectTrigger className="bg-[#18181b] border-zinc-800">
                                        <SelectValue placeholder="Seçiniz" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {MAIN_CATEGORIES.map((cat) => (
                                            <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-zinc-400">Alt Kategori</label>
                                <Select
                                    value={editSubCategory}
                                    onValueChange={setEditSubCategory}
                                    disabled={!editCategory}
                                >
                                    <SelectTrigger className="bg-[#18181b] border-zinc-800">
                                        <SelectValue placeholder="Seçiniz" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(editCategory && CATEGORIES[editCategory] ? CATEGORIES[editCategory] : []).map((sub) => (
                                            <SelectItem key={sub} value={sub}>{sub}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setEditOpen(false)}>Vazgeç</Button>
                            <Button type="submit" disabled={submittingEdit}>
                                {submittingEdit && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Kaydet
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Manage Collection Modules Dialog */}
            <Dialog open={modulesOpen} onOpenChange={setModulesOpen}>
                <DialogContent className="bg-[#121215] border-zinc-800 text-zinc-100 sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Koleksiyon Modüllerini Yönet</DialogTitle>
                        <DialogDescription className="text-zinc-400">
                            Koleksiyona eklenecek modülleri seçin veya çıkarın.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="max-h-72 overflow-y-auto divide-y divide-zinc-800 border border-zinc-800 rounded-xl bg-[#18181b]">
                        {loadingModules ? (
                            <div className="p-8 flex justify-center">
                                <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
                            </div>
                        ) : availableModules.length === 0 ? (
                            <div className="p-6 text-center text-sm text-zinc-400">Eklenebilir modül bulunamadı.</div>
                        ) : (
                            availableModules.map((mod) => {
                                const checked = selectedModuleIds.includes(mod.id);
                                return (
                                    <button
                                        key={mod.id}
                                        type="button"
                                        onClick={() =>
                                            setSelectedModuleIds((prev) =>
                                                prev.includes(mod.id) ? prev.filter((id) => id !== mod.id) : [...prev, mod.id]
                                            )
                                        }
                                        className="w-full flex items-center justify-between p-3.5 text-left hover:bg-zinc-800/50 transition-colors"
                                    >
                                        <span className="font-medium text-sm truncate pr-3">{mod.title}</span>
                                        <span className={`h-5 w-5 rounded border flex items-center justify-center shrink-0 ${checked ? "bg-sky-500 border-sky-500 text-zinc-950" : "border-zinc-600"}`}>
                                            {checked && <Check className="h-3.5 w-3.5" />}
                                        </span>
                                    </button>
                                );
                            })
                        )}
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="ghost" onClick={() => setModulesOpen(false)}>İptal</Button>
                        <Button type="button" onClick={handleSaveModules} disabled={savingModules}>
                            {savingModules && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Güncelle
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
