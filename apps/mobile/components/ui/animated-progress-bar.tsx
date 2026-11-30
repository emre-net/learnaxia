import React, { useEffect, useState } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';

interface AnimatedProgressBarProps {
    progress: number;
    height?: number;
    trackColor?: string;
    fillColor?: string;
    borderRadius?: number;
    duration?: number;
    style?: ViewStyle;
}

export function AnimatedProgressBar({
    progress,
    height = 4,
    trackColor = '#27272A',
    fillColor = '#38BDF8',
    borderRadius = 99,
    duration = 260,
    style,
}: AnimatedProgressBarProps) {
    const [trackWidth, setTrackWidth] = useState(0);
    const clamped = Math.min(100, Math.max(0, Number.isFinite(progress) ? progress : 0));
    const fillPx = useSharedValue(0);

    useEffect(() => {
        if (trackWidth <= 0) return;
        const target = (clamped / 100) * trackWidth;
        fillPx.value = withTiming(target, {
            duration,
            easing: Easing.out(Easing.cubic),
        });
    }, [clamped, trackWidth, duration, fillPx]);

    const fillStyle = useAnimatedStyle(() => ({
        width: fillPx.value,
    }));

    return (
        <View
            onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
            style={[
                {
                    height,
                    backgroundColor: trackColor,
                    borderRadius,
                    overflow: 'hidden',
                },
                style,
            ]}
        >
            <Animated.View
                style={[
                    {
                        height: '100%',
                        backgroundColor: fillColor,
                        borderRadius,
                    },
                    fillStyle,
                ]}
            />
        </View>
    );
}
