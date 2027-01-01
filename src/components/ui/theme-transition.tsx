import { useEffect } from "react";
import { StyleSheet } from "react-native";
import { Moon, Sun } from "lucide-react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { colors } from "@/constants";
import type { UserSettings } from "@/types/user-settings";

type Theme = UserSettings["theme"];

interface Props {
  target: Theme;
  applied: boolean;
  onCovered: (target: Theme) => void;
  onFinish: () => void;
}

export function ThemeTransition({
  target,
  applied,
  onCovered,
  onFinish,
}: Props) {
  const dark = target === "dark";
  const Icon = dark ? Moon : Sun;
  const opacity = useSharedValue(0);
  const turn = useSharedValue(0);

  useEffect(() => {
    turn.value = withTiming(1, {
      duration: 340,
      easing: Easing.out(Easing.cubic),
    });
    opacity.value = withTiming(1, { duration: 120 }, (finished) => {
      if (finished) scheduleOnRN(onCovered, target);
    });
    return () => {
      cancelAnimation(turn);
      cancelAnimation(opacity);
    };
  }, [onCovered, opacity, target, turn]);

  // Reveal only after Uniwind has applied the optimistic theme to the screen.
  useEffect(() => {
    if (!applied) return;
    opacity.value = withTiming(0, { duration: 180 }, (finished) => {
      if (finished) scheduleOnRN(onFinish);
    });
  }, [applied, onFinish, opacity]);

  const cover = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const symbol = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${(dark ? -1 : 1) * 70 * (1 - turn.value)}deg` },
      { scale: 0.75 + 0.25 * turn.value },
    ],
  }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        StyleSheet.absoluteFill,
        styles.center,
        {
          backgroundColor: dark
            ? colors.neutral[900]
            : colors.semantic.background,
        },
        cover,
      ]}
    >
      <Animated.View style={symbol}>
        <Icon
          size={48}
          strokeWidth={1.75}
          color={dark ? colors.brand[300] : colors.brand[700]}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
});
