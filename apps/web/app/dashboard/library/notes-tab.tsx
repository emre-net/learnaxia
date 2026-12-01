
"use client";

import { FileText, BookOpen, PenTool, Trash2 } from "lucide-react";
import Link from "next/link";
import { BrandLoader } from "@/components/ui/brand-loader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useInView } from "react-intersection-observer";
import { useEffect, useMemo, useState } from "react";
import { parseNoteContent } from "@learnaxia/shared";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/use-toast";

interface NotesTabProps {
    viewMode: 'grid' | 'list';
    searchQuery?: string;
    dictionary: any;
}

export function NotesTab({
    viewMode,
    searchQuery = "",
    dictionary
}: NotesTabProps) {
    const { ref, inView } = useInView();
    const queryClient = useQueryClient();
    const { toast } = useToast();
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const handleDelete = async (e: React.MouseEvent, id: string) => {
        e.preventDefault();
        e.stopPropagation();
        if (!confirm("Bu notu kalıcı olarak silmek istediğinize emin misiniz?")) return;
        setDeletingId(id);
        try {
            const res = await fetch(`/api/notes/${id}`, { method: "DELETE" });
            if (!res.ok) throw new Error();
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["library-notes"] }),
                queryClient.invalidateQueries({ queryKey: ["notes"] }),
            ]);
            toast({ title: dictionary.common?.success || "Silindi", description: "Not kalıcı olarak silindi." });
        } catch {
            toast({ title: dictionary.common?.error || "Hata", description: "Not silinemedi.", variant: "destructive" });
        } finally {
            setDeletingId(null);
        }
    };

    const { data, isLoading, isFetchingNextPage, fetchNextPage, hasNextPage } = useInfiniteQuery({
        queryKey: ['library-notes'],
        queryFn: async ({ pageParam = 0 }) => {
            const params = new URLSearchParams({
                limit: '12',
                offset: pageParam.toString(),
            });
            const res = await fetch(`/api/notes?${params}`);
            if (!res.ok) throw new Error('Failed to fetch notes');
            return res.json();
        },
        initialPageParam: 0,
        getNextPageParam: (lastPage, allPages) => {
            const currentTotalItems = allPages.reduce((acc, page) => acc + page.items.length, 0);
            return currentTotalItems < lastPage.total ? currentTotalItems : undefined;
        }
    });

    useEffect(() => {
        if (inView && hasNextPage && !isFetchingNextPage) {
            fetchNextPage();
        }
    }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage]);

    const items = useMemo(() => (data ? data.pages.flatMap(page => page.items) : []), [data]);
    const filteredItems = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return items;
        return items.filter((note: any) => {
            const parsed = parseNoteContent(note.content);
            return (
                (note.title || "").toLowerCase().includes(q) ||
                parsed.plainText.toLowerCase().includes(q) ||
                (note.module?.title || "").toLowerCase().includes(q) ||
                (note.solvedQuestion?.questionText || "").toLowerCase().includes(q)
            );
        });
    }, [items, searchQuery]);

    if (isLoading) {
        return (
            <div className={viewMode === 'grid' ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" : "flex flex-col gap-4"}>
                {[1, 2, 3, 4, 5, 6].map((i) => (
                    <Skeleton key={i} className={viewMode === 'grid' ? "h-[300px] w-full" : "h-[80px] w-full"} />
                ))}
            </div>
        );
    }

    if (!isLoading && filteredItems.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[360px] border border-dashed border-zinc-800 bg-[#121215]/70 rounded-2xl p-8 text-center">
                <FileText className="h-10 w-10 text-zinc-500 mb-4" />
                <h3 className="text-lg font-semibold text-zinc-100">
                    {searchQuery ? dictionary.common.noResults : dictionary.library.notes.noNotes}
                </h3>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className={cn(
                viewMode === 'grid'
                    ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
                    : "flex flex-col gap-3"
            )}>
                {filteredItems.map((note: any) => {
                    const parsed = parseNoteContent(note.content);
                    const snippet = parsed.plainText.trim() || (parsed.drawing ? "El yazısı / çizim içeren not" : "...");
                    const sourceBadge = note.moduleId
                        ? dictionary.library.notes.moduleNote
                        : note.solvedQuestionId
                        ? dictionary.library.notes.aiSolution
                        : dictionary.library.types.note;
                    const sourceTitle = note.module?.title
                        || (note.solvedQuestion?.questionText ? `${note.solvedQuestion.questionText.substring(0, 36)}...` : null);

                    return (
                        <Link href={`/dashboard/notes/${note.id}`} key={note.id} className="block group">
                            <Card className="h-full bg-[#121215] border-white/[0.08] hover:border-sky-500/40 transition-colors cursor-pointer">
                                <CardHeader className="p-4 pb-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5">
                                            <Badge variant="secondary" className="text-[10px] bg-[#18181b] text-zinc-300 border border-white/[0.06]">
                                                {sourceBadge}
                                            </Badge>
                                            {parsed.drawing && (
                                                <Badge variant="outline" className="text-[10px] border-sky-500/30 text-sky-400 gap-1">
                                                    <PenTool className="h-2.5 w-2.5" />
                                                    Çizim
                                                </Badge>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-[10px] text-zinc-500">
                                                {new Date(note.updatedAt).toLocaleDateString('tr-TR')}
                                            </span>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-7 w-7 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10"
                                                onClick={(e) => handleDelete(e, note.id)}
                                                disabled={deletingId === note.id}
                                                aria-label="Notu sil"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                    <CardTitle className="text-sm mt-2 text-zinc-100 group-hover:text-sky-400 transition-colors line-clamp-1">
                                        {note.title || dictionary.library.notes.untitledNote}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-4 pt-0">
                                    <p className="text-sm text-zinc-400 line-clamp-3">
                                        {snippet}
                                    </p>
                                    {sourceTitle && (
                                        <div className="mt-3 text-[11px] font-medium text-sky-400 flex items-center gap-1 truncate">
                                            <BookOpen className="h-3 w-3 shrink-0" />
                                            <span className="truncate">{sourceTitle}</span>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </Link>
                    );
                })}
            </div>

            {hasNextPage && (
                <div ref={ref} className="flex justify-center py-8">
                    {isFetchingNextPage ? (
                        <div className="flex items-center gap-2 text-muted-foreground font-medium">
                            <BrandLoader size="sm" />
                            Daha fazla yükleniyor...
                        </div>
                    ) : (
                        <div className="h-8"></div>
                    )}
                </div>
            )}
        </div>
    );
}
