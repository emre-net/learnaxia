import React, { useEffect, useMemo } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
    Extrapolation,
    interpolate,
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { t } from '@learnaxia/shared';
import { NativeRichText } from '@/components/ui/rich-math-text';

interface FlashcardStageProps {
    frontText: string;
    backText: string;
    explanation?: string;
    imageUrl?: string;
    flipped: boolean;
    onToggleFlip: () => void;
    onGrade: (quality: number) => void;
    language: 'tr' | 'en';
}

/**
 * Isolated per-card Flashcard view owning its own flip and swipe shared values.
 * Keeping Reanimated state local prevents cross-card flip/drag bleed during card transitions.
 */
export function FlashcardStage({
    frontText,
    backText,
    explanation,
    imageUrl,
    flipped,
    onToggleFlip,
    onGrade,
    language,
}: FlashcardStageProps) {
    const flipProgress = useSharedValue(flipped ? 1 : 0);
    const dragX = useSharedValue(0);
    const graded = useSharedValue(false);

    useEffect(() => {
        flipProgress.value = withTiming(flipped ? 1 : 0, { duration: 340 });
    }, [flipped, flipProgress]);

    const frontAnimStyle = useAnimatedStyle(() => ({
        transform: [{ rotateY: `${interpolate(flipProgress.value, [0, 1], [0, 180], Extrapolation.CLAMP)}deg` }],
        backfaceVisibility: 'hidden',
    }));

    const backAnimStyle = useAnimatedStyle(() => ({
        transform: [{ rotateY: `${interpolate(flipProgress.value, [0, 1], [180, 360], Extrapolation.CLAMP)}deg` }],
        backfaceVisibility: 'hidden',
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
    }));

    const swipeCardStyle = useAnimatedStyle(() => ({
        transform: [
            { translateX: dragX.value },
            { rotateZ: `${interpolate(dragX.value, [-180, 0, 180], [-7, 0, 7], Extrapolation.CLAMP)}deg` },
        ],
    }));

    const rightOverlayStyle = useAnimatedStyle(() => ({
        opacity: interpolate(dragX.value, [25, 110], [0, 1], Extrapolation.CLAMP),
    }));

    const leftOverlayStyle = useAnimatedStyle(() => ({
        opacity: interpolate(dragX.value, [-110, -25], [1, 0], Extrapolation.CLAMP),
    }));

    const panGesture = useMemo(
        () =>
            Gesture.Pan()
                .activeOffsetX([-20, 20])
                .failOffsetY([-15, 15])
                .onUpdate((e) => {
                    if (graded.value) return;
                    dragX.value = e.translationX;
                })
                .onEnd((e) => {
                    if (graded.value) return;
                    if (e.translationX > 105) {
                        graded.value = true;
                        dragX.value = withTiming(420, { duration: 160 }, (finished) => {
                            if (finished) runOnJS(onGrade)(4);
                        });
                    } else if (e.translationX < -105) {
                        graded.value = true;
                        dragX.value = withTiming(-420, { duration: 160 }, (finished) => {
                            if (finished) runOnJS(onGrade)(1);
                        });
                    } else {
                        dragX.value = withSpring(0, { damping: 16, stiffness: 160 });
                    }
                }),
        [dragX, graded, onGrade]
    );

    const hasValidImage = Boolean(imageUrl && (imageUrl.startsWith('data:') || imageUrl.startsWith('http')));

    return (
        <View style={styles.stage}>
            <GestureDetector gesture={panGesture}>
                <Animated.View style={swipeCardStyle}>
                    <TouchableOpacity activeOpacity={0.96} onPress={onToggleFlip} style={styles.flashcard}>
                        <Animated.View
                            style={[styles.cardFace, frontAnimStyle]}
                            pointerEvents={flipped ? 'none' : 'auto'}
                        >
                            <View style={styles.label}>
                                <Text style={styles.labelText}>{t('study.questionLabel', language)}</Text>
                            </View>
                            {hasValidImage && (
                                <View style={styles.cardImageWrap}>
                                    <Image source={{ uri: imageUrl }} style={styles.cardImage} resizeMode="contain" />
                                </View>
                            )}
                            <ScrollView
                                contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
                                showsVerticalScrollIndicator={false}
                            >
                                <NativeRichText text={frontText} style={styles.cardText} />
                            </ScrollView>
                            <View style={styles.tapHint}>
                                <Ionicons name="sync-outline" size={14} color="#71717A" />
                                <Text style={styles.tapHintText}>{t('study.flipHint', language)}</Text>
                            </View>
                        </Animated.View>

                        <Animated.View
                            style={[styles.cardFace, styles.cardFaceBack, backAnimStyle]}
                            pointerEvents={flipped ? 'auto' : 'none'}
                        >
                            <View style={[styles.label, { borderColor: 'rgba(56, 189, 248, 0.3)' }]}>
                                <Text style={[styles.labelText, { color: '#38BDF8' }]}>
                                    {t('study.answerLabel', language)}
                                </Text>
                            </View>
                            <ScrollView
                                contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
                                showsVerticalScrollIndicator={false}
                            >
                                <NativeRichText text={backText} style={styles.cardText} />
                                {explanation ? (
                                    <Text style={styles.cardExplanationText}>{explanation}</Text>
                                ) : null}
                            </ScrollView>
                            <View style={styles.tapHint}>
                                <Ionicons name="sync-outline" size={14} color="#38BDF8" />
                                <Text style={[styles.tapHintText, { color: '#38BDF8' }]}>
                                    {t('study.swipeHint', language)}
                                </Text>
                            </View>
                        </Animated.View>

                        <Animated.View style={[styles.swipeTagRight, rightOverlayStyle]} pointerEvents="none">
                            <Text style={styles.swipeTagRightText}>{t('study.rate.good', language)}</Text>
                        </Animated.View>
                        <Animated.View style={[styles.swipeTagLeft, leftOverlayStyle]} pointerEvents="none">
                            <Text style={styles.swipeTagLeftText}>{t('study.rate.again', language)}</Text>
                        </Animated.View>
                    </TouchableOpacity>
                </Animated.View>
            </GestureDetector>
        </View>
    );
}

const styles = StyleSheet.create({
    stage: {
        flex: 1,
        justifyContent: 'center',
    },
    flashcard: {
        width: '100%',
        minHeight: 420,
        borderRadius: 28,
        backgroundColor: '#121215',
        borderWidth: 1,
        borderColor: '#27272A',
        overflow: 'hidden',
    },
    cardFace: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 26,
        backfaceVisibility: 'hidden',
        backgroundColor: '#121215',
    },
    cardFaceBack: {
        backgroundColor: '#141418',
    },
    label: {
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 99,
        backgroundColor: '#18181B',
        borderWidth: 1,
        borderColor: '#27272A',
    },
    labelText: {
        color: '#A1A1AA',
        fontWeight: '700',
        fontSize: 11,
    },
    cardImageWrap: {
        width: '100%',
        height: 130,
        borderRadius: 12,
        backgroundColor: '#18181B',
        overflow: 'hidden',
        marginTop: 10,
    },
    cardImage: {
        width: '100%',
        height: '100%',
    },
    cardText: {
        color: '#F4F4F5',
        fontSize: 22,
        fontWeight: '700',
        textAlign: 'center',
        lineHeight: 31,
    },
    cardExplanationText: {
        color: '#A1A1AA',
        fontSize: 13,
        textAlign: 'center',
        marginTop: 14,
        lineHeight: 19,
    },
    tapHint: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    tapHintText: {
        color: '#71717A',
        fontSize: 12,
        fontWeight: '500',
    },
    swipeTagRight: {
        position: 'absolute',
        top: 22,
        left: 22,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 10,
        borderWidth: 1.5,
        borderColor: '#38BDF8',
        backgroundColor: 'rgba(56, 189, 248, 0.16)',
    },
    swipeTagRightText: {
        color: '#38BDF8',
        fontWeight: '800',
        fontSize: 13,
    },
    swipeTagLeft: {
        position: 'absolute',
        top: 22,
        right: 22,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 10,
        borderWidth: 1.5,
        borderColor: '#FB7185',
        backgroundColor: 'rgba(244, 63, 94, 0.16)',
    },
    swipeTagLeftText: {
        color: '#FB7185',
        fontWeight: '800',
        fontSize: 13,
    },
});
