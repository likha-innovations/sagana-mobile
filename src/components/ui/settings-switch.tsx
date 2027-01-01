import { useThemeColors } from "@/hooks/use-theme-colors";
import { useEffect } from "react";
import { Pressable } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { colors } from "@/constants";
import { Text } from "./text";
import { usePressGuard } from "@/hooks/use-press-guard";

type Props = {
  label: string;
  icon: LucideIcon;
  checked: boolean;
  disabled: boolean;
  onToggle: () => Promise<unknown>;
};

// React Native adaptation of the press interaction at https://21st.dev/@kuratlielia/components/switch
export function SettingsSwitch({
  label,
  icon: Icon,
  checked,
  disabled,
  onToggle,
}: Props) {
  const palette = useThemeColors();
  const guard = usePressGuard(180);
  const reduced = useReducedMotion();
  const position = useSharedValue(Number(checked));
  const stretch = useSharedValue(0);

  useEffect(() => {
    const target = Number(checked);
    position.value = reduced
      ? target
      : withSpring(target, {
          damping: 22,
          stiffness: 320,
          mass: 0.65,
          overshootClamping: true,
        });
  }, [checked, position, reduced]);

  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      position.value,
      [0, 1],
      [palette.switchOff, colors.brand[500]],
    ),
  }));
  const thumb = useAnimatedStyle(() => ({
    width: 22 + stretch.value,
    transform: [{ translateX: position.value * (20 - stretch.value) }],
  }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPressIn={() => {
        if (!reduced) stretch.value = withTiming(5, { duration: 100 });
      }}
      onPressOut={() => {
        stretch.value = withTiming(0, { duration: 130 });
      }}
      onPress={guard(onToggle)}
      className="min-h-15 flex-row items-center gap-4 rounded-lg px-4.5 py-2"
    >
      <Icon size={18} color={palette.subtle} />
      <Text className="ml-1 flex-1 font-sans text-sm text-foreground">
        {label}
      </Text>
      <Animated.View
        style={[{ width: 48, height: 28, borderRadius: 14, padding: 3 }, track]}
      >
        <Animated.View
          style={[
            {
              height: 22,
              borderRadius: 11,
              backgroundColor: colors.neutral[50],
              shadowColor: colors.neutral[900],
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.16,
              shadowRadius: 2,
              elevation: 2,
            },
            thumb,
          ]}
        />
      </Animated.View>
    </Pressable>
  );
}
