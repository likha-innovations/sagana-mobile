import { useEffect, useRef, type ReactNode } from 'react';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

export type StepDirection = 'forward' | 'back';

interface StepTransitionProps {
  stepKey: string | number;
  direction: StepDirection;
  children: ReactNode;
  className?: string;
}

export function StepTransition({
  stepKey,
  direction,
  children,
  className,
}: StepTransitionProps) {
  const reducedMotion = useReducedMotion();
  const isFirstRender = useRef(true);
  const translateX = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    if (reducedMotion) {
      translateX.value = 0;
      opacity.value = 1;
      return;
    }

    translateX.value = direction === 'forward' ? 32 : -32;
    opacity.value = 0.35;

    const easing = Easing.out(Easing.cubic);
    translateX.value = withTiming(0, { duration: 220, easing });
    opacity.value = withTiming(1, { duration: 180, easing });
  }, [stepKey, direction, reducedMotion, translateX, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View className={className} style={animatedStyle}>
      {children}
    </Animated.View>
  );
}
