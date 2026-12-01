import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
    View, Text, TouchableOpacity, ScrollView,
    StyleSheet, StatusBar, KeyboardAvoidingView, Platform, Alert
} from 'react-native';
import { Screen } from '@/components/ui/screen';
import { BrandLoader } from '@/components/ui/brand-loader';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
    FadeIn, FadeInDown,
    SlideInLeft, SlideInRight, SlideOutLeft, SlideOutRight,
    ZoomIn,
} from 'react-native-reanimated';
import { AnimatedProgressBar } from '@/components/ui/animated-progress-bar';
import * as Haptics from 'expo-haptics';
import { t, resolveTrueFalseAnswer } from '@learnaxia/shared';
import { useLanguage } from '@/hooks/use-language';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import { MCCard } from '@/components/study/mc-card';
import { TrueFalseCard } from '@/components/study/tf-card';
import { GapCard } from '@/components/study/gap-card';
import { FlashcardStage } from '@/components/study/flashcard-stage';
import { OfflineStorageService } from '@/services/offline-storage.service';

interface StudyItem {
    id: string;
    type: string;
    content: {
        question?: string;
        answer?: string | boolean;
        front?: string;
        back?: string;
        content?: string;
        correctAnswer?: string | boolean;
        options?: string[];
        explanation?: string;
        statement?: string;
        text?: string;
        answers?: string[];
        isTrue?: boolean;
        image?: string;
        imageUrl?: string;
    };
}

const VALID_MODES = ['NORMAL', 'WRONG_ONLY', 'SM2', 'REVIEW', 'QUIZ', 'AI_SMART'];

const SM2_BUTTONS = [
    { quality: 1, key: 'study.rate.again', fallback: 'Tekrar', color: '#FB7185', bg: 'rgba(244, 63, 94, 0.12)', border: 'rgba(244, 63, 94, 0.35)' },
    { quality: 2, key: 'study.rate.hard', fallback: 'Zor', color: '#FBBF24', bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.35)' },
    { quality: 4, key: 'study.rate.good', fallback: 'İyi', color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.12)', border: 'rgba(56, 189, 248, 0.35)' },
    { quality: 5, key: 'study.rate.easy', fallback: 'Kolay', color: '#34D399', bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.35)' },
] as const;

export default function StudyScreen() {
    const params = useLocalSearchParams<{ id: string; mode?: string }>();
    const id = params.id;
    const requestedMode = params.mode && VALID_MODES.includes(params.mode.toUpperCase())
        ? params.mode.toUpperCase()
        : 'NORMAL';

    const router = useRouter();
    const { language } = useLanguage();
    const { user } = useAuth();
    const showTimer = (user as any)?.settings?.showStudyTimer !== false;

    const [studyModule, setStudyModule] = useState<{ title: string; items: StudyItem[] } | null>(null);
    const [sessionId, setSessionId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [showAnswer, setShowAnswer] = useState(false);
    const [startTime, setStartTime] = useState<number>(Date.now());
    const [elapsedSeconds, setElapsedSeconds] = useState(0);
    const [sessionComplete, setSessionComplete] = useState(false);
    const [correctCount, setCorrectCount] = useState(0);
    const [totalAnswered, setTotalAnswered] = useState(0);
    const [bookmarkedItems, setBookmarkedItems] = useState<Set<string>>(new Set());
    const [isOffline, setIsOffline] = useState(false);
    const [emptyQueueReason, setEmptyQueueReason] = useState<'NONE' | 'SM2' | 'WRONG_ONLY'>('NONE');
    const [reloadTrigger, setReloadTrigger] = useState(0);
    const [navDirection, setNavDirection] = useState<1 | -1>(1);
    const totalAnsweredRef = useRef(0);
    const correctCountRef = useRef(0);
    const gradingLockRef = useRef(false);
    const elapsedSecondsRef = useRef(0);
    const answeredItemIdsRef = useRef<Set<string>>(new Set());

    useEffect(() => {
        elapsedSecondsRef.current = elapsedSeconds;
    }, [elapsedSeconds]);

    useEffect(() => {
        if (loading || sessionComplete || !showTimer) return;
        const timer = setInterval(() => {
            setElapsedSeconds((s) => s + 1);
        }, 1000);
        return () => clearInterval(timer);
    }, [loading, sessionComplete, showTimer]);

    useEffect(() => {
        const initStudy = async () => {
            setLoading(true);
            setEmptyQueueReason('NONE');
            totalAnsweredRef.current = 0;
            correctCountRef.current = 0;
            gradingLockRef.current = false;
            answeredItemIdsRef.current = new Set();
            try {
                OfflineStorageService.processSyncQueue(api).catch(() => {});

                const moduleRes = await api.get(`/mobile/study/${id}`);
                const mod = moduleRes.data.module;

                await OfflineStorageService.cacheModule(mod);

                const sessionRes = await api.post('/mobile/study/start', {
                    moduleId: id,
                    mode: requestedMode,
                });

                const hasServerItemsArray = Array.isArray(sessionRes.data?.items);
                let items: StudyItem[];
                if (hasServerItemsArray) {
                    items = sessionRes.data.items;
                    if (items.length === 0 && (requestedMode === 'SM2' || requestedMode === 'WRONG_ONLY')) {
                        setEmptyQueueReason(requestedMode);
                    }
                } else {
                    items = mod.items || [];
                }

                setStudyModule({ title: mod.title, items });
                setIsOffline(false);
                setSessionId(sessionRes.data.sessionId);

                if (Array.isArray(sessionRes.data?.bookmarkedItemIds)) {
                    setBookmarkedItems(new Set(sessionRes.data.bookmarkedItemIds));
                }

                const resumeIdx =
                    typeof sessionRes.data?.resumedFromIndex === 'number' &&
                    sessionRes.data.resumedFromIndex >= 0 &&
                    sessionRes.data.resumedFromIndex < items.length
                        ? sessionRes.data.resumedFromIndex
                        : 0;
                setCurrentIndex(resumeIdx);
                setStartTime(Date.now());
            } catch {
                const cached = await OfflineStorageService.getCachedModule(id);
                if (cached && cached.items && cached.items.length > 0) {
                    setStudyModule(cached);
                    setIsOffline(true);
                    setSessionId(`offline_session_${Date.now()}`);
                    setCurrentIndex(0);
                    setStartTime(Date.now());
                } else {
                    setStudyModule(null);
                }
            } finally {
                setLoading(false);
            }
        };
        if (id) initStudy();
    }, [id, requestedMode, reloadTrigger]);

    const logItemAnswer = useCallback(
        (quality: number) => {
            const isCorrect = quality >= 3;
            const currentCard = studyModule?.items?.[currentIndex];
            const cardId = currentCard?.id;

            // Guard against double-scoring if user navigates back with prevCard and re-grades the same item
            if (cardId && answeredItemIdsRef.current.has(cardId)) {
                return isCorrect;
            }
            if (cardId) {
                answeredItemIdsRef.current.add(cardId);
            }

            totalAnsweredRef.current += 1;
            setTotalAnswered(totalAnsweredRef.current);
            if (isCorrect) {
                correctCountRef.current += 1;
                setCorrectCount(correctCountRef.current);
            }

            if (sessionId && currentCard) {
                const itemId = currentCard.id;
                const durationMs = Date.now() - startTime;

                if (isOffline) {
                    OfflineStorageService.queueStudyAnswer({
                        moduleId: id,
                        itemId,
                        quality,
                        durationMs,
                        isCorrect,
                    });
                } else {
                    api.post('/mobile/study/log', {
                        sessionId,
                        itemId,
                        quality,
                        durationMs,
                    }).catch(() => {
                        OfflineStorageService.queueStudyAnswer({
                            moduleId: id,
                            itemId,
                            quality,
                            durationMs,
                            isCorrect,
                        });
                    });
                }
            }
            return isCorrect;
        },
        [sessionId, studyModule, currentIndex, startTime, isOffline, id]
    );

    const advanceCard = useCallback(() => {
        gradingLockRef.current = false;
        if (currentIndex < (studyModule?.items?.length || 0) - 1) {
            setNavDirection(1);
            setCurrentIndex((prev) => prev + 1);
            setShowAnswer(false);
            setStartTime(Date.now());
        } else {
            setSessionComplete(true);
            if (isOffline) {
                OfflineStorageService.queueStudySessionComplete({
                    moduleId: id,
                    totalAnswered: totalAnsweredRef.current,
                    correctCount: correctCountRef.current,
                    durationSeconds: elapsedSecondsRef.current,
                });
            }
        }
    }, [currentIndex, studyModule?.items?.length, isOffline, id]);

    // Flashcard SM-2 rating / swipe handler
    const gradeFlashcard = useCallback(
        (quality: number) => {
            if (gradingLockRef.current) return;
            gradingLockRef.current = true;
            const isCorrect = logItemAnswer(quality);
            if (isCorrect) {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } else {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            }
            advanceCard();
        },
        [logItemAnswer, advanceCard]
    );

    // Interactive card (MC / TF / GAP) single-source answer logger (zero double count!)
    const handleInteractiveAnswer = useCallback(
        (isCorrect: boolean) => {
            logItemAnswer(isCorrect ? 4 : 1);
            setShowAnswer(true);
        },
        [logItemAnswer]
    );

    const handleFlip = useCallback(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setShowAnswer((prev) => !prev);
    }, []);

    const prevCard = useCallback(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        if (currentIndex > 0) {
            gradingLockRef.current = false;
            setNavDirection(-1);
            setCurrentIndex((prev) => prev - 1);
            setShowAnswer(false);
        }
    }, [currentIndex]);

    const toggleBookmark = useCallback(
        (itemId: string) => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            const wasBookmarked = bookmarkedItems.has(itemId);

            setBookmarkedItems((prev) => {
                const next = new Set(prev);
                if (wasBookmarked) next.delete(itemId);
                else next.add(itemId);
                return next;
            });

            const method = wasBookmarked ? 'delete' : 'post';
            api[method](`/mobile/items/${itemId}/bookmark`).catch(() => {
                setBookmarkedItems((prev) => {
                    const next = new Set(prev);
                    if (wasBookmarked) next.add(itemId);
                    else next.delete(itemId);
                    return next;
                });
            });
        },
        [bookmarkedItems]
    );

    const handleExitPress = useCallback(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        if (totalAnswered > 0 && !sessionComplete) {
            Alert.alert(
                'Çalışmadan Çık',
                'İlerlemeniz kaydedildi. Oturumu şimdi sonlandırmak istiyor musunuz?',
                [
                    { text: 'Devam Et', style: 'cancel' },
                    { text: 'Çık', style: 'destructive', onPress: () => router.back() },
                ]
            );
        } else {
            router.back();
        }
    }, [totalAnswered, sessionComplete, router]);

    const formatTimer = (sec: number) => {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    if (loading) {
        return (
            <Screen style={{ backgroundColor: '#09090B', justifyContent: 'center', alignItems: 'center' }}>
                <BrandLoader size="lg" label={t('common.loading', language)} />
            </Screen>
        );
    }

    if (!studyModule || !studyModule.items || studyModule.items.length === 0) {
        const emptyTitle =
            emptyQueueReason === 'SM2'
                ? (language === 'en' ? 'All Caught Up!' : 'Bugünlük Tekrar Tamamlandı!')
                : emptyQueueReason === 'WRONG_ONLY'
                    ? (language === 'en' ? 'No Mistakes to Review!' : 'Hatalı Soru Bulunamadı!')
                    : (language === 'en' ? 'No Study Items Found' : 'Çalışılacak İçerik Bulunamadı');
        const emptyDesc =
            emptyQueueReason === 'SM2'
                ? (language === 'en'
                    ? 'You have no SM-2 cards due right now in this module.'
                    : 'Bu modülde şu an vadesi gelmiş SM-2 kartı yok.')
                : emptyQueueReason === 'WRONG_ONLY'
                    ? (language === 'en'
                        ? 'You have no wrong answers recorded in this module yet.'
                        : 'Bu modülde henüz yanlış cevaplanmış soru bulunmuyor.')
                    : (language === 'en'
                        ? 'No ready cards found or network connection could not be established.'
                        : 'Bu modülde seçilen mod için hazır kart yok veya ağ bağlantısı kurulamadı.');

        return (
            <Screen style={{ backgroundColor: '#09090B', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 }}>
                <Ionicons
                    name={emptyQueueReason !== 'NONE' ? 'checkmark-circle-outline' : 'alert-circle-outline'}
                    size={48}
                    color={emptyQueueReason !== 'NONE' ? '#10B981' : '#71717A'}
                    style={{ marginBottom: 14 }}
                />
                <Text style={{ color: '#F4F4F5', fontSize: 18, fontWeight: '700', marginBottom: 8, textAlign: 'center' }}>
                    {emptyTitle}
                </Text>
                <Text style={{ color: '#A1A1AA', fontSize: 14, textAlign: 'center', marginBottom: 22 }}>
                    {emptyDesc}
                </Text>
                {emptyQueueReason !== 'NONE' && (
                    <TouchableOpacity
                        onPress={() => router.replace(`/study/${id}?mode=NORMAL` as any)}
                        style={[styles.primaryBtn, { marginBottom: 12 }]}
                    >
                        <Text style={styles.primaryBtnText}>
                            {language === 'en' ? 'Study All Cards' : 'Tüm Kartları Çalış'}
                        </Text>
                    </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => router.back()} style={styles.secondaryBtn}>
                    <Text style={styles.secondaryBtnText}>{t('common.back', language)}</Text>
                </TouchableOpacity>
            </Screen>
        );
    }

    if (sessionComplete) {
        const accuracy = totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;
        const wrongCount = Math.max(0, totalAnswered - correctCount);
        return (
            <Screen style={{ backgroundColor: '#09090B', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 }}>
                <StatusBar barStyle="light-content" backgroundColor="#09090B" />
                <Animated.View entering={FadeInDown.duration(380)} style={{ width: '100%', alignItems: 'center' }}>
                    <Animated.View
                        entering={ZoomIn.springify().damping(14).stiffness(220)}
                        style={styles.completeIcon}
                    >
                        <Ionicons name="trophy" size={44} color="#38BDF8" />
                    </Animated.View>
                    <Text style={styles.completeTitle}>{t('study.summary.title', language)}</Text>
                    <Text style={styles.completeSub}>{studyModule.title}</Text>

                    <View style={styles.statsGrid}>
                        <View style={styles.resultCard}>
                            <Text style={styles.resultValue}>%{accuracy}</Text>
                            <Text style={styles.resultLabel}>{t('study.summary.accuracy', language)}</Text>
                        </View>
                        <View style={styles.resultCard}>
                            <Text style={styles.resultValue}>{correctCount}/{totalAnswered}</Text>
                            <Text style={styles.resultLabel}>{t('study.summary.correct', language)}</Text>
                        </View>
                        <View style={styles.resultCard}>
                            <Text style={styles.resultValue}>{formatTimer(elapsedSeconds)}</Text>
                            <Text style={styles.resultLabel}>{language === 'en' ? 'Time' : 'Süre'}</Text>
                        </View>
                    </View>

                    {wrongCount > 0 && !isOffline && (
                        <TouchableOpacity
                            style={[styles.primaryBtn, { backgroundColor: '#F59E0B' }]}
                            onPress={() => router.replace(`/study/${id}?mode=WRONG_ONLY` as any)}
                        >
                            <Text style={styles.primaryBtnText}>
                                {t('study.summary.reviewWrong', language, { count: wrongCount })}
                            </Text>
                        </TouchableOpacity>
                    )}

                    <TouchableOpacity
                        style={styles.primaryBtn}
                        onPress={() => {
                            setSessionComplete(false);
                            setCurrentIndex(0);
                            totalAnsweredRef.current = 0;
                            correctCountRef.current = 0;
                            gradingLockRef.current = false;
                            answeredItemIdsRef.current = new Set();
                            setCorrectCount(0);
                            setTotalAnswered(0);
                            setElapsedSeconds(0);
                            setShowAnswer(false);
                            setReloadTrigger((r) => r + 1);
                        }}
                    >
                        <Text style={styles.primaryBtnText}>{t('study.summary.studyAgain', language)}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.secondaryBtn} onPress={() => router.back()}>
                        <Text style={styles.secondaryBtnText}>{t('study.summary.backToModule', language)}</Text>
                    </TouchableOpacity>
                </Animated.View>
            </Screen>
        );
    }

    const currentItem = studyModule.items[currentIndex];
    const itemType = (currentItem.type || '').toUpperCase();
    const isMC = itemType === 'MC';
    const isTrueFalse = itemType === 'TRUE_FALSE' || itemType === 'TF';
    const isGap = itemType === 'GAP';
    const isInteractive = isMC || isTrueFalse || isGap;
    const isFlashcard = !isInteractive;

    const c = currentItem.content || {};
    const img = c.image || c.imageUrl || '';
    const progress = ((currentIndex + 1) / studyModule.items.length) * 100;
    const isBookmarked = bookmarkedItems.has(currentItem.id);

    return (
        <Screen style={{ backgroundColor: '#09090B', flex: 1 }}>
            <StatusBar barStyle="light-content" backgroundColor="#09090B" />
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 }}
            >
                {isOffline && (
                    <View style={styles.offlineBanner}>
                        <Ionicons name="cloud-offline" size={14} color="#F59E0B" />
                        <Text style={styles.offlineBannerText}>Çevrimdışı Mod — Cevaplar yerel kuyruğa kaydediliyor</Text>
                    </View>
                )}

                <View style={styles.headerRow}>
                    <TouchableOpacity onPress={handleExitPress} style={styles.iconBtn}>
                        <Ionicons name="close" size={22} color="#F4F4F5" />
                    </TouchableOpacity>

                    <View style={styles.headerCenter}>
                        <Text style={styles.moduleName} numberOfLines={1}>{studyModule.title}</Text>
                        <View style={styles.progressRow}>
                            <AnimatedProgressBar
                                progress={progress}
                                height={4}
                                trackColor="#27272A"
                                fillColor="#38BDF8"
                                style={{ width: 76 }}
                            />
                            <Text style={styles.progressText}>
                                {currentIndex + 1} / {studyModule.items.length}
                            </Text>
                            {showTimer && (
                                <Text style={styles.timerBadge}>{formatTimer(elapsedSeconds)}</Text>
                            )}
                        </View>
                    </View>

                    <TouchableOpacity onPress={() => toggleBookmark(currentItem.id)} style={styles.iconBtn}>
                        <Ionicons
                            name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                            size={20}
                            color={isBookmarked ? '#F59E0B' : '#A1A1AA'}
                        />
                    </TouchableOpacity>
                </View>

                <View style={styles.cardArea}>
                    <Animated.View
                        key={currentIndex}
                        entering={navDirection >= 0 ? SlideInRight.duration(250) : SlideInLeft.duration(250)}
                        exiting={navDirection >= 0 ? SlideOutLeft.duration(200) : SlideOutRight.duration(200)}
                        style={{ flex: 1, width: '100%' }}
                    >
                        {isMC ? (
                            <ScrollView contentContainerStyle={styles.scrollCardInner} keyboardShouldPersistTaps="handled">
                                <MCCard
                                    question={c.question || c.front || 'Soru eksik'}
                                    options={c.options || []}
                                    correctAnswer={String(c.answer ?? c.correctAnswer ?? '')}
                                    explanation={c.explanation}
                                    imageUrl={img}
                                    onAnswer={handleInteractiveAnswer}
                                />
                            </ScrollView>
                        ) : isTrueFalse ? (
                            <ScrollView contentContainerStyle={styles.scrollCardInner} keyboardShouldPersistTaps="handled">
                                <TrueFalseCard
                                    statement={c.statement || c.question || c.text || 'Önerme eksik'}
                                    correctAnswer={resolveTrueFalseAnswer(c)}
                                    explanation={c.explanation}
                                    imageUrl={img}
                                    onAnswer={handleInteractiveAnswer}
                                />
                            </ScrollView>
                        ) : isGap ? (
                            <ScrollView contentContainerStyle={styles.scrollCardInner} keyboardShouldPersistTaps="handled">
                                <GapCard
                                    text={c.text || c.question || ''}
                                    answers={c.answers || (c.answer ? [String(c.answer)] : [])}
                                    explanation={c.explanation}
                                    imageUrl={img}
                                    onAnswer={handleInteractiveAnswer}
                                />
                            </ScrollView>
                        ) : (
                            <FlashcardStage
                                key={currentItem.id}
                                frontText={String(c.front || c.question || c.content || 'Soru yok')}
                                backText={String(c.back || c.answer || 'Cevap yok')}
                                explanation={c.explanation ? String(c.explanation) : undefined}
                                imageUrl={img}
                                flipped={showAnswer}
                                onToggleFlip={handleFlip}
                                onGrade={gradeFlashcard}
                                language={language}
                            />
                        )}
                    </Animated.View>
                </View>

                <View style={styles.controls}>
                    <TouchableOpacity
                        onPress={prevCard}
                        disabled={currentIndex === 0}
                        style={[styles.navBtn, currentIndex === 0 && { opacity: 0.25 }]}
                    >
                        <Ionicons name="arrow-back" size={22} color="#F4F4F5" />
                    </TouchableOpacity>

                    {isFlashcard && showAnswer ? (
                        <Animated.View entering={FadeInDown.duration(200)} style={styles.sm2Grid}>
                            {SM2_BUTTONS.map((btn) => (
                                <TouchableOpacity
                                    key={btn.quality}
                                    onPress={() => gradeFlashcard(btn.quality)}
                                    style={[
                                        styles.sm2Btn,
                                        { backgroundColor: btn.bg, borderColor: btn.border },
                                    ]}
                                >
                                    <Text style={[styles.sm2BtnText, { color: btn.color }]}>
                                        {t(btn.key as any, language) || btn.fallback}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </Animated.View>
                    ) : isFlashcard ? (
                        <TouchableOpacity onPress={handleFlip} activeOpacity={0.8} style={styles.nextBtn}>
                            <Text style={styles.nextBtnText}>{t('study.showAnswer', language) || 'Cevabı Göster'}</Text>
                            <Ionicons name="eye-outline" size={18} color="#09090B" />
                        </TouchableOpacity>
                    ) : showAnswer ? (
                        <Animated.View entering={FadeIn.duration(180)}>
                            <TouchableOpacity onPress={advanceCard} activeOpacity={0.8} style={styles.nextBtn}>
                                <Text style={styles.nextBtnText}>
                                    {currentIndex === studyModule.items.length - 1
                                        ? (language === 'en' ? 'Finish' : 'Bitir')
                                        : (language === 'en' ? 'Next' : 'Sıradaki')}
                                </Text>
                                <Ionicons name="arrow-forward" size={18} color="#09090B" />
                            </TouchableOpacity>
                        </Animated.View>
                    ) : (
                        <View style={{ flex: 1 }} />
                    )}

                    <View style={{ width: 48 }} />
                </View>
            </KeyboardAvoidingView>
        </Screen>
    );
}

const styles = StyleSheet.create({
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 12,
    },
    iconBtn: {
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: '#121215',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#27272A',
    },
    headerCenter: {
        flex: 1,
        alignItems: 'center',
        paddingHorizontal: 10,
    },
    moduleName: {
        color: '#A1A1AA',
        fontSize: 12,
        fontWeight: '700',
        marginBottom: 6,
    },
    progressRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    progressText: {
        color: '#71717A',
        fontSize: 11,
        fontWeight: '600',
    },
    timerBadge: {
        color: '#38BDF8',
        fontSize: 11,
        fontWeight: '700',
        fontFamily: 'monospace',
    },
    cardArea: {
        flex: 1,
        paddingHorizontal: 18,
    },
    scrollCardInner: {
        flexGrow: 1,
        justifyContent: 'center',
        paddingVertical: 12,
    },
    controls: {
        paddingHorizontal: 18,
        paddingBottom: 30,
        paddingTop: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
    },
    navBtn: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#121215',
        borderWidth: 1,
        borderColor: '#27272A',
        alignItems: 'center',
        justifyContent: 'center',
    },
    sm2Grid: {
        flex: 1,
        flexDirection: 'row',
        gap: 6,
    },
    sm2Btn: {
        flex: 1,
        height: 48,
        borderRadius: 14,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sm2BtnText: {
        fontSize: 12,
        fontWeight: '700',
    },
    nextBtn: {
        backgroundColor: '#38BDF8',
        paddingHorizontal: 26,
        height: 48,
        borderRadius: 24,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    nextBtnText: {
        color: '#09090B',
        fontWeight: '700',
        fontSize: 14,
    },
    completeIcon: {
        width: 84,
        height: 84,
        borderRadius: 28,
        backgroundColor: 'rgba(56, 189, 248, 0.12)',
        borderWidth: 1,
        borderColor: 'rgba(56, 189, 248, 0.25)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 18,
    },
    completeTitle: {
        fontSize: 26,
        fontWeight: '800',
        color: '#F4F4F5',
        marginBottom: 6,
    },
    completeSub: {
        fontSize: 15,
        color: '#A1A1AA',
        marginBottom: 24,
        textAlign: 'center',
    },
    statsGrid: {
        flexDirection: 'row',
        gap: 10,
        width: '100%',
        marginBottom: 26,
    },
    resultCard: {
        flex: 1,
        backgroundColor: '#121215',
        borderRadius: 18,
        padding: 16,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#27272A',
    },
    resultValue: {
        color: '#F4F4F5',
        fontSize: 22,
        fontWeight: '800',
        marginBottom: 4,
    },
    resultLabel: {
        color: '#71717A',
        fontSize: 12,
        fontWeight: '600',
    },
    primaryBtn: {
        width: '100%',
        backgroundColor: '#38BDF8',
        paddingVertical: 16,
        borderRadius: 16,
        alignItems: 'center',
        marginBottom: 12,
    },
    primaryBtnText: {
        color: '#09090B',
        fontWeight: '700',
        fontSize: 15,
    },
    secondaryBtn: {
        width: '100%',
        backgroundColor: '#121215',
        paddingVertical: 16,
        paddingHorizontal: 24,
        borderRadius: 16,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#27272A',
    },
    secondaryBtnText: {
        color: '#F4F4F5',
        fontWeight: '600',
        fontSize: 15,
    },
    offlineBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: 'rgba(245, 158, 11, 0.1)',
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(245, 158, 11, 0.25)',
        paddingVertical: 6,
        paddingHorizontal: 16,
    },
    offlineBannerText: {
        color: '#FCD34D',
        fontSize: 11,
        fontWeight: '600',
    },
});
