import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
    View, Text, TouchableOpacity, ScrollView,
    StyleSheet, StatusBar, KeyboardAvoidingView, Platform, Alert
} from 'react-native';
import { Screen } from '@/components/ui/screen';
import { BrandLoader } from '@/components/ui/brand-loader';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';
import Animated, {
    FadeIn, FadeInDown,
    SlideInRight, SlideOutLeft,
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

interface DailyStudyItem {
    id: string;
    type: string;
    moduleId?: string;
    sessionId?: string;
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

const SM2_BUTTONS = [
    { quality: 1, key: 'study.rate.again', fallback: 'Tekrar', color: '#FB7185', bg: 'rgba(244, 63, 94, 0.12)', border: 'rgba(244, 63, 94, 0.35)' },
    { quality: 2, key: 'study.rate.hard', fallback: 'Zor', color: '#FBBF24', bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.35)' },
    { quality: 4, key: 'study.rate.good', fallback: 'İyi', color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.12)', border: 'rgba(56, 189, 248, 0.35)' },
    { quality: 5, key: 'study.rate.easy', fallback: 'Kolay', color: '#34D399', bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.35)' },
] as const;

export default function DailyStudyScreen() {
    const params = useLocalSearchParams<{ collectionId?: string; title?: string }>();
    const collectionId = typeof params.collectionId === 'string' && params.collectionId ? params.collectionId : null;
    const paramTitle = typeof params.title === 'string' && params.title ? params.title : null;
    const isCollectionMode = Boolean(collectionId);

    const router = useRouter();
    const { language } = useLanguage();
    const isTr = language === 'tr';
    const { user } = useAuth();
    const showTimer = (user as any)?.settings?.showStudyTimer !== false;

    const [studyModule, setStudyModule] = useState<{ title: string; items: DailyStudyItem[] } | null>(null);
    const [sessionId, setSessionId] = useState<string | null>(null);
    const [sessionMap, setSessionMap] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [showAnswer, setShowAnswer] = useState(false);
    const [startTime, setStartTime] = useState<number>(Date.now());
    const [elapsedSeconds, setElapsedSeconds] = useState(0);
    const [sessionComplete, setSessionComplete] = useState(false);
    const [correctCount, setCorrectCount] = useState(0);
    const [totalAnswered, setTotalAnswered] = useState(0);
    const gradingLockRef = useRef(false);
    const answeredItemIdsRef = useRef<Set<string>>(new Set());

    useEffect(() => {
        if (loading || sessionComplete || !showTimer) return;
        const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
        return () => clearInterval(timer);
    }, [loading, sessionComplete, showTimer]);

    useEffect(() => {
        const initStudy = async () => {
            try {
                const sessionRes = collectionId
                    ? await api.post('/study/start-collection', { collectionId })
                    : await api.post('/mobile/study/start-daily');
                if (sessionRes.data?.items && sessionRes.data.items.length > 0) {
                    const resolvedTitle = collectionId
                        ? (paramTitle || sessionRes.data.collectionTitle || sessionRes.data.collection?.title || (isTr ? 'Koleksiyon Çalışması' : 'Collection Study'))
                        : (t('dashboard.dailyReview.title', language) || 'Günlük Tekrar');
                    answeredItemIdsRef.current.clear();
                    setStudyModule({
                        title: resolvedTitle,
                        items: sessionRes.data.items,
                    });
                    setSessionId(sessionRes.data.sessionId || null);
                    setSessionMap(sessionRes.data.sessionMap || {});
                    setStartTime(Date.now());
                } else {
                    setError(
                        collectionId
                            ? (isTr ? 'Bu koleksiyonda çalışılacak aktif kart bulunamadı.' : 'No active cards found in this collection.')
                            : (isTr ? 'Bugün için tekrar edilecek kart kalmadı.' : 'No cards due for review today.')
                    );
                }
            } catch (err: any) {
                setError(
                    err?.response?.data?.error ||
                        (collectionId
                            ? (isTr ? 'Koleksiyon oturumu başlatılamadı.' : 'Could not start collection study session.')
                            : (isTr ? 'Günlük tekrar yüklenemedi.' : 'Could not load daily review.'))
                );
            } finally {
                setLoading(false);
            }
        };
        initStudy();
    }, [language, collectionId, paramTitle, isTr]);

    const logItemAnswer = useCallback(
        (quality: number) => {
            const isCorrect = quality >= 3;
            const item = studyModule?.items?.[currentIndex];
            if (item?.id && answeredItemIdsRef.current.has(item.id)) {
                return isCorrect;
            }
            if (item?.id) {
                answeredItemIdsRef.current.add(item.id);
            }

            setTotalAnswered((prev) => prev + 1);
            if (isCorrect) setCorrectCount((prev) => prev + 1);

            const targetSessionId =
                (item?.moduleId && sessionMap[item.moduleId]) ||
                item?.sessionId ||
                sessionId;

            if (targetSessionId && item) {
                const durationMs = Date.now() - startTime;
                api.post('/mobile/study/log', {
                    sessionId: targetSessionId,
                    itemId: item.id,
                    quality,
                    durationMs,
                }).catch((err) => {
                    if (__DEV__) console.error('[DailyStudyScreen] Failed to log result:', err);
                    if (item.moduleId) {
                        OfflineStorageService.queueStudyAnswer({
                            moduleId: item.moduleId,
                            itemId: item.id,
                            quality,
                            durationMs,
                            isCorrect,
                        });
                    }
                });
            }
            return isCorrect;
        },
        [studyModule, currentIndex, sessionMap, sessionId, startTime]
    );

    const advanceCard = useCallback(() => {
        gradingLockRef.current = false;
        if (currentIndex < (studyModule?.items?.length || 0) - 1) {
            setCurrentIndex((prev) => prev + 1);
            setShowAnswer(false);
            setStartTime(Date.now());
        } else {
            setSessionComplete(true);
        }
    }, [currentIndex, studyModule?.items?.length]);

    const gradeFlashcard = useCallback(
        (quality: number) => {
            if (gradingLockRef.current) return;
            gradingLockRef.current = true;
            const isCorrect = logItemAnswer(quality);
            if (isCorrect) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            advanceCard();
        },
        [logItemAnswer, advanceCard]
    );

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

    const handleExitPress = useCallback(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        if (totalAnswered > 0 && !sessionComplete) {
            Alert.alert(
                isCollectionMode
                    ? (isTr ? 'Koleksiyon Çalışmasından Çık' : 'Exit Collection Study')
                    : (isTr ? 'Günlük Tekrardan Çık' : 'Exit Daily Review'),
                isTr
                    ? 'İlerlemeniz kaydedildi. Oturumu sonlandırmak istiyor musunuz?'
                    : 'Your progress has been saved. Do you want to end the session?',
                [
                    { text: isTr ? 'Devam Et' : 'Continue', style: 'cancel' },
                    { text: isTr ? 'Çık' : 'Exit', style: 'destructive', onPress: () => router.back() },
                ]
            );
        } else {
            router.back();
        }
    }, [totalAnswered, sessionComplete, router, isCollectionMode, isTr]);

    const formatTimer = (sec: number) => {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    if (loading) {
        return (
            <Screen style={styles.centerScreen}>
                <BrandLoader
                    size="lg"
                    label={
                        isCollectionMode
                            ? (isTr ? 'Koleksiyon hazırlanıyor...' : 'Preparing collection...')
                            : (isTr ? 'Günlük tekrar hazırlanıyor...' : 'Preparing daily review...')
                    }
                />
            </Screen>
        );
    }

    if (error || !studyModule || !studyModule.items || studyModule.items.length === 0) {
        return (
            <Screen style={styles.centerScreen}>
                <View style={styles.iconCircle}>
                    <MaterialIcons name={isCollectionMode ? 'folder-open' : 'done-all'} size={44} color="#10B981" />
                </View>
                <Text style={styles.emptyTitle}>
                    {isCollectionMode
                        ? (isTr ? 'Koleksiyon Boş' : 'Empty Collection')
                        : (isTr ? 'Harika İş Çıkardın!' : 'Great Work!')}
                </Text>
                <Text style={styles.emptyDesc}>
                    {error || (isTr ? 'Bugün için tekrar edilecek kart kalmadı.' : 'No cards left to review today.')}
                </Text>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={18} color="#F4F4F5" style={{ marginRight: 8 }} />
                    <Text style={styles.backBtnText}>{isTr ? 'Geri Dön' : 'Go Back'}</Text>
                </TouchableOpacity>
            </Screen>
        );
    }

    if (sessionComplete) {
        const accuracy = totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;
        return (
            <Screen style={styles.centerScreen}>
                <StatusBar barStyle="light-content" backgroundColor="#09090B" />
                <Animated.View entering={FadeInDown.duration(380)} style={{ alignItems: 'center', width: '100%', paddingHorizontal: 24 }}>
                    <Animated.View
                        entering={ZoomIn.springify().damping(14).stiffness(220)}
                        style={styles.iconCircle}
                    >
                        <MaterialIcons name="emoji-events" size={42} color="#38BDF8" />
                    </Animated.View>
                    <Text style={styles.sessionTitle}>
                        {isCollectionMode
                            ? (isTr ? 'Koleksiyon Çalışması Tamamlandı!' : 'Collection Study Complete!')
                            : (isTr ? 'Günlük Tekrar Tamamlandı!' : 'Daily Review Complete!')}
                    </Text>
                    <Text style={styles.sessionSub}>
                        {isCollectionMode
                            ? studyModule.title
                            : (isTr ? 'Bugünkü hedefine başarıyla ulaştın.' : 'You completed your daily goal.')}
                    </Text>

                    <View style={styles.statsRow}>
                        <View style={styles.statBox}>
                            <Text style={styles.statVal}>%{accuracy}</Text>
                            <Text style={styles.statLbl}>{isTr ? 'Doğruluk' : 'Accuracy'}</Text>
                        </View>
                        <View style={styles.statBox}>
                            <Text style={styles.statVal}>{correctCount}/{totalAnswered}</Text>
                            <Text style={styles.statLbl}>{isTr ? 'Doğru' : 'Correct'}</Text>
                        </View>
                        <View style={styles.statBox}>
                            <Text style={styles.statVal}>{formatTimer(elapsedSeconds)}</Text>
                            <Text style={styles.statLbl}>{isTr ? 'Süre' : 'Time'}</Text>
                        </View>
                    </View>

                    <TouchableOpacity onPress={() => router.back()} style={styles.doneBtn}>
                        <Text style={styles.doneBtnText}>{isTr ? 'Geri Dön' : 'Go Back'}</Text>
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

    return (
        <Screen style={styles.screen}>
            <StatusBar barStyle="light-content" backgroundColor="#09090B" />
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 }}
            >
                <View style={styles.header}>
                    <TouchableOpacity onPress={handleExitPress} style={styles.closeBtn}>
                        <Ionicons name="close" size={22} color="#F4F4F5" />
                    </TouchableOpacity>

                    <View style={styles.headerCenter}>
                        <Text style={styles.moduleTitle} numberOfLines={1}>{studyModule.title}</Text>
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

                    <View style={{ width: 40, height: 40 }} />
                </View>

                <View style={styles.cardArea}>
                    <Animated.View
                        key={currentIndex}
                        entering={SlideInRight.duration(250)}
                        exiting={SlideOutLeft.duration(200)}
                        style={{ flex: 1, width: '100%' }}
                    >
                        {isMC ? (
                            <ScrollView contentContainerStyle={styles.scrollCardInner} keyboardShouldPersistTaps="handled">
                                <MCCard
                                    question={c.question || 'Soru eksik'}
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
                    {isFlashcard && showAnswer ? (
                        <Animated.View entering={FadeInDown.duration(200)} style={styles.sm2Grid}>
                            {SM2_BUTTONS.map((btn) => (
                                <TouchableOpacity
                                    key={btn.quality}
                                    onPress={() => gradeFlashcard(btn.quality)}
                                    style={[styles.sm2Btn, { backgroundColor: btn.bg, borderColor: btn.border }]}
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
                                        ? (isTr ? 'Bitir' : 'Finish')
                                        : (isTr ? 'Sıradaki' : 'Next')}
                                </Text>
                                <Ionicons name="arrow-forward" size={18} color="#09090B" />
                            </TouchableOpacity>
                        </Animated.View>
                    ) : null}
                </View>
            </KeyboardAvoidingView>
        </Screen>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: '#09090B' },
    centerScreen: {
        flex: 1, backgroundColor: '#09090B', justifyContent: 'center',
        alignItems: 'center', paddingHorizontal: 24,
    },
    header: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12,
    },
    closeBtn: {
        width: 40, height: 40, borderRadius: 20, backgroundColor: '#121215',
        borderWidth: 1, borderColor: '#27272A', alignItems: 'center', justifyContent: 'center',
    },
    headerCenter: { flex: 1, alignItems: 'center', paddingHorizontal: 10 },
    moduleTitle: { color: '#A1A1AA', fontSize: 12, fontWeight: '700', marginBottom: 6 },
    progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    progressText: { color: '#71717A', fontSize: 11, fontWeight: '600' },
    timerBadge: { color: '#38BDF8', fontSize: 11, fontWeight: '700', fontFamily: 'monospace' },
    cardArea: { flex: 1, paddingHorizontal: 18 },
    scrollCardInner: { flexGrow: 1, justifyContent: 'center', paddingVertical: 12 },
    controls: {
        paddingHorizontal: 18, paddingBottom: 30, paddingTop: 14,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    },
    sm2Grid: { flex: 1, flexDirection: 'row', gap: 6 },
    sm2Btn: {
        flex: 1, height: 48, borderRadius: 14, borderWidth: 1,
        alignItems: 'center', justifyContent: 'center',
    },
    sm2BtnText: { fontSize: 12, fontWeight: '700' },
    nextBtn: {
        backgroundColor: '#38BDF8', paddingHorizontal: 28, height: 48, borderRadius: 24,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    },
    nextBtnText: { color: '#09090B', fontWeight: '700', fontSize: 14 },
    iconCircle: {
        width: 82, height: 82, borderRadius: 28, backgroundColor: '#121215',
        borderWidth: 1, borderColor: '#27272A', alignItems: 'center', justifyContent: 'center', marginBottom: 18,
    },
    emptyTitle: { color: '#F4F4F5', fontSize: 22, fontWeight: '800', marginBottom: 8 },
    emptyDesc: { color: '#A1A1AA', fontSize: 14, textAlign: 'center', marginBottom: 24 },
    backBtn: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: '#121215',
        borderWidth: 1, borderColor: '#27272A', paddingHorizontal: 22, paddingVertical: 14, borderRadius: 14,
    },
    backBtnText: { color: '#F4F4F5', fontWeight: '700', fontSize: 14 },
    sessionTitle: { color: '#F4F4F5', fontSize: 24, fontWeight: '800', marginBottom: 6, textAlign: 'center' },
    sessionSub: { color: '#A1A1AA', fontSize: 14, marginBottom: 22, textAlign: 'center' },
    statsRow: { flexDirection: 'row', gap: 10, width: '100%', marginBottom: 24 },
    statBox: {
        flex: 1, backgroundColor: '#121215', borderWidth: 1, borderColor: '#27272A',
        borderRadius: 16, padding: 14, alignItems: 'center',
    },
    statVal: { color: '#F4F4F5', fontSize: 20, fontWeight: '800', marginBottom: 4 },
    statLbl: { color: '#71717A', fontSize: 12, fontWeight: '600' },
    doneBtn: {
        width: '100%', backgroundColor: '#38BDF8', paddingVertical: 16, borderRadius: 16, alignItems: 'center',
    },
    doneBtnText: { color: '#09090B', fontWeight: '700', fontSize: 15 },
});
