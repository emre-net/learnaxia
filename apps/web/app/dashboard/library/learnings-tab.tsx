"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { LayoutGrid, List, PlayCircle, Clock, Trash2 } from "lucide-react";
import { BrandLoader } from "@/components/ui/brand-loader";
import { toast } from "@/components/ui/use-toast";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";
import { tr, enUS } from "date-fns/locale";
import { useSettingsStore } from "@/stores/settings-store";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

interface LearningJourney {
    id: string;
    title: string;
    topic: string;
    status: string;
    createdAt: string;
    _count: {
        slides: number;
    }
}

interface LearningsTabProps {
    viewMode: 'grid' | 'list';
    searchQuery: string;
    dictionary: any;
}

export function LearningsTab({ viewMode, searchQuery, dictionary }: LearningsTabProps) {
    const { language } = useSettingsStore();
    const queryClient = useQueryClient();

    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            const res = await fetch(`/api/library/journeys/${id}`, { method: 'DELETE' });
            if (!res.ok) throw new Error('Failed to delete journey');
            return res.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['library-journeys'] });
            toast({ title: "Silindi", description: "Öğrenme yolculuğu başarıyla kaldırıldı." });
        },
        onError: () => {
            toast({ title: "Hata", description: "Silme işlemi başarısız oldu.", variant: "destructive" });
        }
    });

    const { data: journeys, isLoading } = useQuery<LearningJourney[]>({
        queryKey: ['library-journeys'],
        queryFn: async () => {
            const res = await fetch('/api/library/journeys');
            if (!res.ok) throw new Error('Failed to fetch journeys');
            return res.json();
        }
    });

    const [progressMap, setProgressMap] = useState<Record<string, number>>({});

    useEffect(() => {
        if (!journeys) return;
        const newMap: Record<string, number> = {};
        for (const j of journeys) {
            const saved = localStorage.getItem(`journey_progress_${j.id}`);
            if (saved) {
                newMap[j.id] = parseInt(saved, 10) + 1; // Slide number (1-indexed)
            } else {
                newMap[j.id] = 1;
            }
        }
        setProgressMap(newMap);
    }, [journeys]);

    if (isLoading) {
        return (
            <div className="flex justify-center items-center py-20">
                <BrandLoader size="lg" />
            </div>
        );
    }

    const filteredJourneys = journeys?.filter(j =>
        j.topic.toLowerCase().includes(searchQuery.toLowerCase()) ||
        j.title.toLowerCase().includes(searchQuery.toLowerCase())
    ) || [];

    const isTr = language === 'tr';

    if (filteredJourneys.length === 0) {
        return (
            <div className="text-center py-20 border border-dashed border-zinc-800 bg-[#121215]/70 rounded-2xl p-8">
                <h3 className="text-xl font-semibold mb-2 text-zinc-100">
                    {searchQuery ? (isTr ? 'Sonuç Bulunamadı' : 'No Results Found') : (isTr ? 'Öğrenme Rotası Bulunamadı' : 'No Learnings Found')}
                </h3>
                <p className="text-zinc-400 mb-4">
                    {isTr ? 'Henüz interaktif bir öğrenme yolculuğu başlatmadınız.' : 'You have not started any interactive learning journeys yet.'}
                </p>
                <Link href="/dashboard/learning/create">
                    <Button className="bg-[#f4f4f5] text-zinc-950 hover:bg-zinc-200 font-semibold">
                        {isTr ? 'Yeni Rota Başlat' : 'Start a New Journey'}
                    </Button>
                </Link>
            </div>
        );
    }

    return (
        <div className={cn(
            viewMode === 'grid'
                ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
                : "flex flex-col gap-4"
        )}>
            {filteredJourneys.map((journey) => {
                const isGenerating = journey.status === 'GENERATING';
                const currentSlide = progressMap[journey.id] || 1;
                const totalSlides = journey._count.slides;
                const isCompleted = journey.status === 'COMPLETED' || (currentSlide >= totalSlides && !isGenerating && totalSlides > 0);

                return (
                    <Card key={journey.id} className={cn(
                        "group bg-[#121215] border-white/[0.08] hover:border-sky-500/40 transition-all duration-300 overflow-hidden relative",
                        viewMode === 'list' && "flex flex-row items-center"
                    )}>
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-sky-500 to-emerald-500 opacity-50 group-hover:opacity-100 transition-opacity" />

                        <CardContent className={cn(
                            "p-5",
                            viewMode === 'list' ? "flex-1 pb-5" : "pb-2"
                        )}>
                            <div className="flex justify-between items-start mb-2">
                                <Badge variant="secondary" className="bg-sky-500/10 text-sky-400 border border-sky-500/20">
                                    {journey.topic}
                                </Badge>
                                <div className="flex items-center gap-2">
                                    <span className="text-xs text-zinc-400 flex items-center">
                                        <Clock className="h-3 w-3 mr-1" />
                                        {formatDistanceToNow(new Date(journey.createdAt), {
                                            addSuffix: true,
                                            locale: language === 'tr' ? tr : enUS
                                        })}
                                    </span>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10"
                                        disabled={deleteMutation.isPending}
                                        onClick={(e) => {
                                            e.preventDefault();
                                            if (confirm(isTr ? "Bu öğrenme yolculuğunu kalıcı olarak silmek istediğinize emin misiniz?" : "Are you sure you want to permanently delete this journey?")) {
                                                deleteMutation.mutate(journey.id);
                                            }
                                        }}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>

                            <h3 className="font-semibold text-lg line-clamp-2 mt-3 text-zinc-100">{journey.title}</h3>

                            <div className="mt-4 text-sm text-zinc-400 flex flex-col gap-1">
                                <div>
                                    {isTr ? 'Durum:' : 'Status:'}{' '}
                                    {isGenerating ? <BrandLoader size="sm" className="inline mr-2" /> : (isCompleted ? (isTr ? 'Tamamlandı' : 'Completed') : (isTr ? 'Aktif' : 'Active'))}
                                </div>
                                <div>
                                    {isTr ? 'İlerleme:' : 'Progress:'}{' '}
                                    {isGenerating ? (isTr ? 'Üretiliyor...' : 'Generating...') : `${currentSlide} / ${totalSlides} ${isTr ? 'Slayt' : 'Slides'}`}
                                </div>
                            </div>
                        </CardContent>

                        <CardFooter className={cn(
                            "p-5 pt-0",
                            viewMode === 'list' && "pt-5 pb-5 w-48 justify-end"
                        )}>
                            <Link href={`/dashboard/learning/j/${journey.id}`} className="w-full">
                                <Button className="w-full gap-2 transition-transform group-hover:scale-[1.02]" variant={isCompleted ? "outline" : "default"}>
                                    <PlayCircle className="h-4 w-4" />
                                    {isGenerating
                                        ? (isTr ? "Durumu Gör" : "Check Status")
                                        : isCompleted
                                        ? (isTr ? "Tekrar Gözden Geçir" : "Review Journey")
                                        : (isTr ? "Devam Et" : "Continue")}
                                </Button>
                            </Link>
                        </CardFooter>
                    </Card>
                )
            })}
        </div>
    );
}
