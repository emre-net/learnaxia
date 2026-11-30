import { BottomTabBarButtonProps } from '@react-navigation/bottom-tabs';
import { PlatformPressable } from '@react-navigation/elements';
import * as Haptics from 'expo-haptics';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

export function HapticTab({ children, style, onPressIn, onPressOut, ...props }: BottomTabBarButtonProps) {
  const pressScale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  return (
    <PlatformPressable
      {...props}
      style={style}
      onPressIn={(ev) => {
        pressScale.value = withSpring(0.9, { damping: 16, stiffness: 360, mass: 0.7 });
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPressIn?.(ev);
      }}
      onPressOut={(ev) => {
        pressScale.value = withSpring(1, { damping: 14, stiffness: 280, mass: 0.7 });
        onPressOut?.(ev);
      }}
    >
      <Animated.View style={[{ alignItems: 'center', justifyContent: 'center' }, animatedStyle]}>
        {children}
      </Animated.View>
    </PlatformPressable>
  );
}
