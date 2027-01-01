import { useCallback, useState } from "react";
import { RefreshControl } from "react-native";
import { onlineManager, useQueryClient } from "@tanstack/react-query";
import NetInfo from "@react-native-community/netinfo";
import { useThemeColors } from "@/hooks/use-theme-colors";

export function usePullToRefresh(onRefresh?: () => Promise<unknown>) {
  const palette = useThemeColors();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const state = await NetInfo.fetch();
      const isOnline =
        state.isConnected === true && state.isInternetReachable !== false;
      onlineManager.setOnline(isOnline);

      if (onRefresh) {
        await onRefresh();
      } else {
        await queryClient.refetchQueries({ type: "active" });
      }
    } finally {
      setRefreshing(false);
    }
  }, [onRefresh, queryClient]);

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={() => void handleRefresh()}
      tintColor={palette.accent}
      progressBackgroundColor={palette.scheme === "dark" ? palette.sheet : undefined}
      colors={[palette.accent]}
    />
  );

  return { refreshing, onRefresh: handleRefresh, refreshControl };
}
