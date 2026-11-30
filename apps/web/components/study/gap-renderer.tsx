"use client";

import { useTranslation } from "@/lib/i18n/i18n";
import { useStudyStore } from "@/stores/study-store";
import { useState, useEffect, useMemo, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CheckCircle2, XCircle } from "lucide-react";
import Image from "next/image";
import { playStudySound } from "@/lib/audio";
import { parseGapSegments, evaluateGapAnswers } from "@learnaxia/shared";
import { RichMathText } from "@/components/shared/rich-math-text";

export function GapRenderer({ item }: { item: any }) {
    const { setFeedback, feedback, setCorrectCount, correctCount, setWrongCount, wrongCount } = useStudyStore();
    const { t } = useTranslation();

    const [userAnswers, setUserAnswers] = useState<string[]>([]);
    const actualContent = item?.content?.content || item?.content || {};
    const imageUrl = actualContent.image || actualContent.imageUrl || "";

    const rawText = String(actualContent.text || actualContent.question || "");
    const explicitAnswers = useMemo<string[] | undefined>(() => {
        if (Array.isArray(actualContent.answers) && actualContent.answers.length > 0) {
            return actualContent.answers.map((a: unknown) => String(a ?? ""));
        }
        if (actualContent.answer) return [String(actualContent.answer)];
        if (actualContent.gap) return [String(actualContent.gap)];
        return undefined;
    }, [actualContent]);

    const { segments, answers: correctAnswersList } = useMemo(
        () => parseGapSegments(rawText, explicitAnswers),
        [rawText, explicitAnswers]
    );

    const gapCount = useMemo(
        () => segments.filter((seg) => seg.type === "gap").length,
        [segments]
    );

    // Initialize state when item changes
    useEffect(() => {
        setUserAnswers(new Array(gapCount).fill(""));
    }, [item.id, gapCount]);

    const evaluation = useMemo(
        () => evaluateGapAnswers(userAnswers, correctAnswersList, "tr"),
        [userAnswers, correctAnswersList]
    );

    const checkAnswer = () => {
        if (userAnswers.every((a) => !a.trim())) return;

        const { allCorrect } = evaluateGapAnswers(userAnswers, correctAnswersList, "tr");
        setFeedback(allCorrect ? "CORRECT" : "WRONG");
        playStudySound(allCorrect ? "SUCCESS" : "FAILURE");

        if (allCorrect) setCorrectCount(correctCount + 1);
        else setWrongCount(wrongCount + 1);
    };

    const handleInputChange = (index: number, value: string) => {
        if (feedback) return;
        const newAnswers = [...userAnswers];
        newAnswers[index] = value;
        setUserAnswers(newAnswers);
    };

    const inputRefs = useRef<HTMLInputElement[]>([]);

    return (
        <div className="w-full max-w-3xl flex flex-col gap-6">
            <Card className="p-6 sm:p-8 text-center bg-[#121215] border border-white/[0.06] rounded-2xl shadow-none min-h-[260px] flex flex-col items-center justify-center gap-6">
                {imageUrl && (imageUrl.startsWith("data:") || imageUrl.startsWith("http")) && (
                    <div className="relative h-52 w-full overflow-hidden rounded-xl bg-[#18181b] border border-white/[0.06]">
                        <Image unoptimized fill src={imageUrl} alt="Soru görseli" className="object-contain" />
                    </div>
                )}

                <div className="text-xl sm:text-2xl font-semibold leading-loose max-w-full text-[#f4f4f5]">
                    {segments.map((seg, i) => {
                        if (seg.type === "gap") {
                            const gapIndex = seg.gapIndex ?? 0;
                            const answer = userAnswers[gapIndex] || "";

                            let borderColor = "border-white/[0.12]";
                            let bgColor = "bg-[#18181b]";
                            let textColor = "text-[#f4f4f5]";

                            if (feedback) {
                                const isCorrect = evaluation.perGap[gapIndex] ?? false;
                                borderColor = isCorrect ? "border-emerald-500/70" : "border-rose-500/70";
                                bgColor = isCorrect ? "bg-emerald-500/15" : "bg-rose-500/15";
                                textColor = isCorrect ? "text-emerald-300" : "text-rose-300";
                            }

                            return (
                                <span key={i} className="inline-block mx-1.5 align-middle">
                                    <Input
                                        ref={(el) => {
                                            if (el) inputRefs.current[gapIndex] = el;
                                        }}
                                        value={answer}
                                        onChange={(e) => handleInputChange(gapIndex, e.target.value)}
                                        className={cn(
                                            "w-32 h-10 text-center font-medium transition-all inline-flex rounded-xl",
                                            borderColor,
                                            bgColor,
                                            textColor,
                                            !feedback && "focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                                        )}
                                        disabled={!!feedback}
                                        placeholder="?"
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                e.preventDefault();
                                                if (gapIndex === gapCount - 1) {
                                                    checkAnswer();
                                                } else {
                                                    inputRefs.current[gapIndex + 1]?.focus();
                                                }
                                            }
                                        }}
                                    />
                                </span>
                            );
                        }

                        return (
                            <span key={i} className="inline">
                                <RichMathText text={seg.content} compact />
                            </span>
                        );
                    })}
                </div>
            </Card>

            {!feedback && (
                <Button
                    className="w-full h-12 text-lg"
                    size="lg"
                    onClick={checkAnswer}
                    disabled={userAnswers.every(a => !a.trim())}
                >
                    {t('study.check')}
                </Button>
            )}

            {feedback && (
                <div className={cn(
                    "p-6 rounded-2xl text-center font-medium animate-in fade-in slide-in-from-bottom-2 border",
                    feedback === 'CORRECT'
                        ? "bg-emerald-500/12 border-emerald-500/35 text-emerald-300"
                        : "bg-rose-500/12 border-rose-500/35 text-rose-300"
                )}>
                    {feedback === 'CORRECT' ? (
                        <div className="flex flex-col gap-2 items-center">
                            <CheckCircle2 className="h-8 w-8 text-emerald-400 mb-1" />
                            <span className="text-xl font-bold">{t('study.correct')}</span>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-3">
                            <div className="flex items-center justify-center gap-2 text-xl font-bold text-rose-400">
                                <XCircle className="h-6 w-6" />
                                <span>{t('study.partialWrong')}</span>
                            </div>
                            <div className="text-sm mt-1 bg-[#121215] border border-white/[0.08] p-4 rounded-xl inline-block max-w-lg mx-auto">
                                <span className="block mb-2 font-semibold text-zinc-300">{t('study.correctAnswers')}</span>
                                <div className="flex flex-wrap gap-2 justify-center">
                                    {correctAnswersList.map((ans: string, i: number) => (
                                        <span key={i} className="px-2.5 py-1 bg-sky-500/15 rounded-lg border border-sky-500/30 text-sky-300 font-mono">
                                            {i + 1}. {ans}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
