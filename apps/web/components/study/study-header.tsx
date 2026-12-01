"use client";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useStudyStore } from "@/stores/study-store";
import { useTranslation } from "@/lib/i18n/i18n";
import { X } from "lucide-react";
import { NotesSidebar } from "@/components/notes/notes-sidebar";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useRouter } from "next/navigation";

import { StudyTimer } from "./study-timer";

export function StudyHeader() {
    const router = useRouter();
    const {
        items,
        currentIndex,
        correctCount,
        wrongCount,
        moduleId,
        isGuest,
        sessionId
    } = useStudyStore();

    const { t } = useTranslation();

    if (!items.length) return null;

    const isGuestSession = isGuest || sessionId?.startsWith('guest_') || moduleId === 'tutorial';
    const isCollectionMode = typeof moduleId === 'string' && moduleId.startsWith('COLLECTION:');
    const collectionId = isCollectionMode ? moduleId.slice('COLLECTION:'.length) : null;
    const activeItemModuleId = (items[currentIndex] as { moduleId?: string } | undefined)?.moduleId;
    const notesModuleId =
        activeItemModuleId ||
        (moduleId && moduleId !== 'DAILY_MIXED' && !isCollectionMode ? moduleId : '');
    const progressValue = ((currentIndex) / items.length) * 100;

    const handleExit = () => {
        if (isGuestSession) {
            router.push('/');
        } else if (isCollectionMode && collectionId) {
            router.push(`/dashboard/collections/${collectionId}`);
        } else if (moduleId === 'DAILY_MIXED') {
            router.push('/dashboard');
        } else {
            router.push(`/dashboard/modules/${moduleId}`);
        }
    };

    return (
        <header className="w-full max-w-5xl flex items-center justify-between py-4 mb-8">
            <div className="flex items-center gap-4 flex-1">
                <AlertDialog>
                    <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label={t('common.exit')}>
                            <X className="h-5 w-5" />
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                {t('common.confirmExit')}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {t('common.exitDescription', { progress: `${currentIndex + 1}/${items.length}` })}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>
                                {t('common.cancel')}
                            </AlertDialogCancel>
                            <AlertDialogAction onClick={handleExit} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                {t('common.exit')}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>

                <StudyTimer />

                <div className="flex flex-col w-full max-w-xs gap-1 ml-4">
                    <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{t('study.progress')}</span>
                        <span>{currentIndex + 1} / {items.length}</span>
                    </div>
                    <Progress value={progressValue} className="h-2" aria-label={t('study.progress')} />
                </div>
            </div>

            <div className="flex gap-4 text-sm font-medium items-center">
                <span className="text-green-500">{correctCount}</span>
                <span className="text-red-500">{wrongCount}</span>
                {!isGuestSession && notesModuleId && (
                    <>
                        <div className="h-4 w-[1px] bg-border mx-2" />
                        <NotesSidebar moduleId={notesModuleId} itemId={items[currentIndex]?.id || undefined} />
                    </>
                )}
            </div>
        </header>
    );
}
