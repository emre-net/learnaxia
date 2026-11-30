"use client";

import { Button } from "@/components/ui/button";
import { useStudyStore } from "@/stores/study-store";
import { useSettingsStore } from "@/stores/settings-store";
import { getStudyDictionary } from "@/lib/i18n/dictionaries";
import { ArrowRight, Check, RotateCcw } from "lucide-react";
import { useEffect, useCallback, useState } from "react";
import { playStudySound } from "@/lib/audio";

export function StudyControls({ onNext }: { onNext: (result: any) => void }) {
    const [isProcessing, setIsProcessing] = useState(false);
    const {
        items,
        currentIndex,
        mode,
        isFlipped,
        selectedOption,
        feedback,
        setFeedback,
        correctCount,
        setCorrectCount,
        wrongCount,
        setWrongCount
    } = useStudyStore();

    const { language } = useSettingsStore();
    const dict = getStudyDictionary(language);

    const currentItem = items[currentIndex];

    const handleNextItem = useCallback(() => {
        if (isProcessing) return;
        setIsProcessing(true);
        onNext({
            itemId: currentItem.id,
            result: feedback === 'CORRECT' ? 'CORRECT' : 'WRONG',
            quality: feedback === 'CORRECT' ? 5 : 1
        });
    }, [currentItem.id, feedback, onNext, isProcessing]);

    const handleRate = useCallback((quality: number) => {
        if (isProcessing) return;
        setIsProcessing(true);
        // Quality: 0-1 (Wrong/Hard), 2-3 (Good/Ok), 4-5 (Easy/Perfect)
        // Map to: "AGAIN", "HARD", "GOOD", "EASY"
        let result = "GOOD";
        if (quality <= 1) result = "AGAIN";
        else if (quality <= 3) result = "HARD";
        else if (quality >= 5) result = "EASY";

        const isCorrect = quality > 1;
        if (isCorrect) setCorrectCount(correctCount + 1);
        else setWrongCount(wrongCount + 1);

        onNext({ itemId: currentItem.id, result, quality });
    }, [correctCount, currentItem.id, onNext, setCorrectCount, setWrongCount, wrongCount, isProcessing]);

    // Reset processing state when item changes
    useEffect(() => {
        setIsProcessing(false);
    }, [currentItem.id]);

    const handleShowAnswer = useCallback(() => {
        setFeedback('WRONG');
        playStudySound('FAILURE');
        setWrongCount(wrongCount + 1);
    }, [setFeedback, setWrongCount, wrongCount]);

    const handleQuizStep = useCallback(() => {
        if (!feedback) {
            handleShowAnswer();
        } else {
            handleNextItem();
        }
    }, [feedback, handleNextItem, handleShowAnswer]);

    // Handle Keyboard Shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const target = e.target;
            if (
                e.metaKey ||
                e.ctrlKey ||
                e.altKey ||
                (target instanceof HTMLElement &&
                    (target.tagName === "INPUT" ||
                        target.tagName === "TEXTAREA" ||
                        target.tagName === "SELECT" ||
                        target.isContentEditable ||
                        Boolean(target.closest('[contenteditable="true"]'))))
            ) {
                return;
            }

            // QUIZ / MC / GAP / TRUE_FALSE: Next Question or Show Answer
            const itemType = currentItem.type as string;
            if (mode === 'QUIZ' || itemType === 'MC' || itemType === 'GAP' || itemType === 'TRUE_FALSE' || itemType === 'TF') {
                if (e.code === 'Enter' || e.code === 'NumpadEnter') {
                    e.preventDefault();
                    handleQuizStep();
                    return;
                }
                if (feedback && (e.code === 'ArrowRight' || e.code === 'Space')) {
                    e.preventDefault();
                    handleNextItem();
                    return;
                }
                // No need to return here, let it fall through if needed
            }

            // FLASHCARD: Vote when flipped (Space flip is handled cleanly by FlashcardRenderer)
            if (mode !== 'QUIZ' && currentItem.type === 'FLASHCARD' && isFlipped) {
                switch (e.code) {
                    case 'ArrowLeft': handleRate(1); break; // Again
                    case 'ArrowDown': handleRate(2); break; // Hard
                    case 'ArrowUp': handleRate(4); break;   // Good 
                    case 'ArrowRight': handleRate(5); break; // Easy
                    case 'Digit1': handleRate(1); break;
                    case 'Digit2': handleRate(2); break;
                    case 'Digit3': handleRate(4); break;
                    case 'Digit4': handleRate(5); break;
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [mode, isFlipped, feedback, selectedOption, handleRate, currentItem, handleNextItem, handleQuizStep]);

    const itemType = currentItem.type as string;
    if (mode === 'QUIZ' || itemType === 'MC' || itemType === 'GAP' || itemType === 'TRUE_FALSE' || itemType === 'TF') {
        const isLastItem = currentIndex === items.length - 1;

        return (
            <div className="flex gap-4 mt-8 w-full max-w-md">
                {!feedback ? (
                    <Button
                        variant="outline"
                        className="w-full text-lg h-12 border-2 border-dashed hover:border-primary hover:bg-primary/5 transition-all btn-press"
                        size="lg"
                        onClick={handleShowAnswer}
                    >
                        <RotateCcw className="mr-2 h-5 w-5 opacity-50" />
                        {dict.showAnswer || "Cevabı Gör"}
                    </Button>
                ) : (
                    <Button
                        disabled={isProcessing}
                        className={isLastItem ? "w-full text-lg h-12 bg-green-600 hover:bg-green-700 text-white btn-press" : "w-full text-lg h-12 btn-press"}
                        size="lg"
                        onClick={handleNextItem}
                    >
                        {isLastItem ? (
                            <>{dict.finishSession || "Bitir"} <Check className="ml-2 h-5 w-5" /></>
                        ) : (
                            <>{dict.nextQuestion || "Sıradaki"} <ArrowRight className="ml-2 h-5 w-5" /></>
                        )}
                    </Button>
                )}
            </div>
        );
    }

    // Flashcard Controls
    if (!isFlipped) {
        return (
            <div className="mt-8 text-muted-foreground text-sm">
                {dict.flipInstruction}
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-4 mt-8 w-full max-w-2xl animate-in slide-in-from-bottom-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Button
                    variant="outline"
                    disabled={isProcessing}
                    className="flex flex-col h-20 gap-1 bg-rose-500/12 hover:bg-rose-500/20 text-rose-300 border-rose-500/35 rounded-2xl btn-press"
                    onClick={() => handleRate(1)}
                >
                    <div className="flex items-center gap-1.5">
                        <RotateCcw className="h-4 w-4" />
                        <span className="font-bold">{dict.rate.again}</span>
                    </div>
                    <span className="text-xs opacity-75">{dict.rate.againTime}</span>
                </Button>
                <Button
                    variant="outline"
                    disabled={isProcessing}
                    className="flex flex-col h-20 gap-1 bg-amber-500/12 hover:bg-amber-500/20 text-amber-300 border-amber-500/35 rounded-2xl btn-press"
                    onClick={() => handleRate(2)}
                >
                    <span className="text-base font-bold">{dict.rate.hard}</span>
                    <span className="text-xs opacity-75">{dict.rate.hardTime}</span>
                </Button>
                <Button
                    variant="outline"
                    disabled={isProcessing}
                    className="flex flex-col h-20 gap-1 bg-sky-500/12 hover:bg-sky-500/20 text-sky-300 border-sky-500/35 rounded-2xl btn-press"
                    onClick={() => handleRate(4)}
                >
                    <span className="text-base font-bold">{dict.rate.good}</span>
                    <span className="text-xs opacity-75">{dict.rate.goodTime}</span>
                </Button>
                <Button
                    variant="outline"
                    disabled={isProcessing}
                    className="flex flex-col h-20 gap-1 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/35 rounded-2xl btn-press"
                    onClick={() => handleRate(5)}
                >
                    <div className="flex items-center gap-1.5">
                        <Check className="h-4 w-4" />
                        <span className="font-bold">{dict.rate.easy}</span>
                    </div>
                    <span className="text-xs opacity-75">{dict.rate.easyTime}</span>
                </Button>
            </div>
            <div className="text-center text-xs text-zinc-400 mt-1">
                {dict.keyboardHint}
            </div>
        </div>
    );
}
