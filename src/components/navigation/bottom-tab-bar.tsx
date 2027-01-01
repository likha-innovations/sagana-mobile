import React, { type ComponentProps } from "react";
import { View, Text, Pressable, Platform, StyleSheet } from "react-native";
import type { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { createLogger } from "@/lib/logger";
import { navigationGuard } from "@/lib/navigation-guard";
import { useTabBarHeight } from "@/hooks/use-tab-bar-height";
import { colors } from "@/constants";
import { useUniwind } from "uniwind";

const logger = createLogger("Navigation");

// Derive from Expo Router's Tabs to avoid a duplicate @react-navigation type mismatch.
type BottomTabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>["tabBar"]>
>[0];

export function BottomTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const dark = useUniwind().theme === "dark";
  const setHeight = useTabBarHeight((state) => state.setHeight);

  return (
    <View
      className="bg-background border-border"
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      style={[
        styles.wrapper,
        {
          paddingBottom: Math.max(insets.bottom, 20),
        },
      ]}
    >
      <View style={styles.tabContainer}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;

          const label =
            options.tabBarLabel !== undefined
              ? options.tabBarLabel
              : options.title !== undefined
                ? options.title
                : route.name;

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              if (!navigationGuard.tryAcquire(250)) return;
              if (Platform.OS !== "web") {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }
              logger.screen(route.name);
              navigation.navigate(route.name, route.params);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: "tabLongPress",
              target: route.key,
            });
          };

          const activeColor = dark ? colors.brand[300] : colors.brand[500];
          const inactiveColor = dark ? colors.neutral[200] : colors.gray.textIcon;
          const color = isFocused ? activeColor : inactiveColor;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel}
              testID={options.tabBarButtonTestID}
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.tabButton}
            >
              <View style={styles.iconContainer}>
                {options.tabBarIcon?.({
                  focused: isFocused,
                  color,
                  size: 24,
                })}
              </View>
              <Text style={[styles.tabLabel, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {typeof label === "string" ? label : ""}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    zIndex: 100,
  },
  tabContainer: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingTop: 15,
  },
  tabButton: {
    flex: 1,
    minWidth: 48,
    minHeight: 48,
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
    gap: 4,
  },
  iconContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  tabLabel: {
    fontSize: 12,
    fontFamily: "SpotifyMix-Regular",
  },
});
