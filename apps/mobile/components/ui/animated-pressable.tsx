import React from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from 'react-native-reanimated';

interface AnimatedPressableProps extends Omit<PressableProps, 'style'> {
    style?: StyleProp<ViewStyle>;
    scaleTo?: number;
    children: React.ReactNode;
}

export function AnimatedPressable({
    style,
    scaleTo = 0.96,
    onPressIn,
    onPressOut,
    disabled,
    children,
    ...rest
}: AnimatedPressableProps) {
    const scale = useSharedValue(1);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
    }));

    return (
        <Pressable
            {...rest}
            disabled={disabled}
            onPressIn={(ev) => {
                if (!disabled) {
                    scale.value = withSpring(scaleTo, { damping: 18, stiffness: 360, mass: 0.7 });
                }
                onPressIn?.(ev);
            }}
            onPressOut={(ev) => {
                scale.value = withSpring(1, { damping: 15, stiffness: 300, mass: 0.7 });
                onPressOut?.(ev);
            }}
        >
            <Animated.View style={[style, animatedStyle]}>
                {children}
            </Animated.View>
        </Pressable>
    );
}
