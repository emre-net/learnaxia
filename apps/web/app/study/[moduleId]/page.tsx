"use client";

import { useEffect, useRef, useState, Suspense } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { useStudyStore, StudyMode } from "@/stores/study-store";
import { useSettingsStore } from "@/stores/settings-store";
import { getStudyDictionary } from "@/lib/i18n/dictionaries";
import { AlertCircle } from "lucide-react";
import { BrandLoader } from "@/components/ui/brand-loader";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

import { StudyHeader } from "@/components/study/study-header";
import { FlashcardRenderer } from "@/components/study/flashcard-renderer";
import { QuizRenderer } from "@/components/study/quiz-renderer";
import { TrueFalseRenderer } from "@/components/study/true-false-renderer";
import { GapRenderer } from "@/components/study/gap-renderer";
import { StudyControls } from "@/components/study/study-controls";
import { StudySummary } from "@/components/study/study-summary";

function StudyInterface() {
    const { items, currentIndex, mode, nextItem, sessionId, isGuest, moduleId } = useStudyStore();
    const currentItem = items[currentIndex];
    const cardStartRef = useRef<number>(Date.now());

    useEffect(() => {
        cardStartRef.current = Date.now();
    }, [currentItem?.id]);

    if (!currentItem) {
        return <StudySummary />;
    }

    const handleNext = async (result: any) => {
        const elapsedMs = Math.min(300_000, Math.max(500, Date.now() - cardStartRef.current));
        try {
            await fetch('/api/study/log', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sessionId,
                    itemId: result.itemId,
                    quality: result.quality,
                    durationMs: elapsedMs
                })
            });

            // Guest local persistence via Dexie IndexedDB (progress + sessions + itemSessions)
            if (isGuest || sessionId?.startsWith('guest_')) {
                try {
                    const { db } = await import('@/lib/guest-db');
                    const now = new Date();
                    const guestSid = sessionId || `guest_${moduleId || 'tutorial'}`;
                    const existingProgress = await db.guestProgress.get(result.itemId);
                    const isCorrect = result.quality >= 3;
                    await db.guestProgress.put({
                        itemId: result.itemId,
                        moduleId: moduleId || 'tutorial',
                        contentHash: currentItem?.hash || existingProgress?.contentHash || 'guest_item_hash',
                        correctCount: (existingProgress?.correctCount ?? 0) + (isCorrect ? 1 : 0),
                        wrongCount: (existingProgress?.wrongCount ?? 0) + (isCorrect ? 0 : 1),
                        lastResult: isCorrect ? 'CORRECT' : 'WRONG',
                        lastReviewedAt: now,
                    });
                    const existingSess = await db.guestSessions.get(guestSid);
                    await db.guestSessions.put({
                        id: guestSid,
                        moduleId: moduleId || 'tutorial',
                        startedAt: existingSess?.startedAt || now,
                        completedAt: now,
                        durationMs: (existingSess?.durationMs ?? 0) + elapsedMs,
                        mode: (mode === 'QUIZ' ? 'NORMAL' : mode) as any,
                    });
                    await db.guestItemSessions.put({
                        id: `${guestSid}_${result.itemId}_${Date.now()}`,
                        sessionId: guestSid,
                        itemId: result.itemId,
                        result: isCorrect ? 'CORRECT' : 'WRONG',
                        durationMs: elapsedMs,
                        createdAt: now,
                    });
                } catch (dexieErr) {
                    console.warn("Guest local storage write bypassed", dexieErr);
                }
            }
        } catch (error) {
            console.error("Failed to log progress", error);
        }

        nextItem();
    };

    return (
        <div className="flex flex-col items-center min-h-screen p-4 bg-[#09090b] text-[#f4f4f5]">
            <StudyHeader />

            <div className="flex-1 w-full flex flex-col items-center justify-center max-w-5xl">
                <motion.div
                    key={currentItem.id}
                    initial={{ opacity: 0, x: 20, scale: 0.99 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="w-full flex justify-center"
                >
                    {(() => {
                        const itemType = currentItem.type as string;
                        if (itemType === 'TRUE_FALSE' || itemType === 'TF') return <TrueFalseRenderer item={currentItem} />;
                        if (itemType === 'GAP') return <GapRenderer item={currentItem} />;
                        if (mode === 'QUIZ' || itemType === 'MC') return <QuizRenderer item={currentItem} />;
                        return <FlashcardRenderer item={currentItem} />;
                    })()}
                </motion.div>

                <StudyControls onNext={handleNext} />
            </div>
        </div>
    );
}

function StudyPageContent() {
    const params = useParams();
    const searchParams = useSearchParams();
    const router = useRouter();
    const initSession = useStudyStore(state => state.initSession);
    const { language } = useSettingsStore();
    const dict = getStudyDictionary(language);

    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const moduleId = params.moduleId as string;
    const mode = (searchParams.get('mode') as StudyMode) || 'NORMAL';

    useEffect(() => {
        async function startSession() {
            try {
                setIsLoading(true);
                const res = await fetch('/api/study/start', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ moduleId, mode })
                });

                if (!res.ok) {
                    const err = await res.json();
                    throw new Error(err.error || dict.errorStarting);
                }

                const data = await res.json();

                if (data.items.length === 0) {
                    setError(dict.noItems);
                    setIsLoading(false);
                    return;
                }

                initSession(moduleId, data.items, mode, data.resumedFromIndex, data.sessionId, data.isGuest);
            } catch (err: any) {
                console.error(err);
                setError(err.message || dict.errorStarting);
            } finally {
                setIsLoading(false);
            }
        }

        startSession();
    }, [moduleId, mode, initSession, dict.errorStarting, dict.noItems]);

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center h-screen gap-4">
                <BrandLoader size="lg" />
                <p className="text-muted-foreground animate-pulse">{dict.initializing}</p>
            </div>
        );
    }

    if (error) {
        const backToModuleLabel = dict.summary.backToModule;
        return (
            <div className="flex flex-col items-center justify-center h-screen gap-4 p-4 text-center">
                <AlertCircle className="h-10 w-10 text-destructive" />
                <h2 className="text-xl font-semibold">{dict.errorStarting}</h2>
                <p className="text-muted-foreground max-w-sm">{error}</p>
                <Button variant="outline" onClick={() => router.push(moduleId === 'tutorial' ? '/' : `/dashboard/modules/${moduleId}`)}>
                    {moduleId === 'tutorial' ? 'Ana Sayfaya Dön' : backToModuleLabel}
                </Button>
            </div>
        );
    }

    return <StudyInterface />;
}

export default function StudyPage() {
    return (
        <Suspense fallback={<div className="flex justify-center items-center h-screen"><BrandLoader size="lg" /></div>}>
            <StudyPageContent />
        </Suspense>
    );
}
