import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTabBarHeight, useManualPanelHeight } from "./use-tab-bar-height";
import { useOfflineBannerState } from "@/components/ui/offline-banner";
import { layout } from "@/constants";

export function useDynamicLayout() {
  const insets = useSafeAreaInsets();
  const isBannerVisible = useOfflineBannerState((state) => state.visible);

  // The floating tab bar overlays the screen. To prevent content from being trapped underneath,
  // we dynamically calculate its height based on the device's bottom inset (safe area).
  const measuredHeight = useTabBarHeight((state) => state.height);
  const manualPanelHeight = useManualPanelHeight((state) => state.height);
  const manualPanelClearance =
    manualPanelHeight > 0 ? manualPanelHeight + 12 : 0;
  const tabBarHeight =
    measuredHeight ||
    layout.tabBar.contentHeight +
      Math.max(insets.bottom, layout.tabBar.minBottomPadding);

  // The padding to add to the bottom of ScrollViews so the last item clears the tab bar and any floating manual panel
  const scrollPaddingBottom = tabBarHeight + 24 + manualPanelClearance;

  // The absolute bottom offset for floating pills/buttons to sit right above the tab bar
  const floatingBottom = tabBarHeight + 24 + manualPanelClearance;

  // Standard bottom padding for stack/non-tab ScrollViews to comfortably clear device insets and any floating manual panel
  const stackScrollPadding = Math.max(insets.bottom, 24) + 16 + manualPanelClearance;

  // Standard top padding for custom screen headers
  const headerPaddingTop = isBannerVisible ? 16 : Math.max(insets.top, 16);
  const screenPaddingTop = isBannerVisible ? 16 : Math.max(insets.top, 48);

  return {
    insets,
    tabBarHeight,
    scrollPaddingBottom,
    floatingBottom,
    stackScrollPadding,
    headerPaddingTop,
    screenPaddingTop,
  };
}
