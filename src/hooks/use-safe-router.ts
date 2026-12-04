import { useMemo } from 'react';
import { useRouter } from 'expo-router';
import {
  DEFAULT_NAVIGATION_COOLDOWN_MS,
  guardRouter,
  navigationGuard,
} from '@/lib/navigation-guard';

export function useSafeRouter(cooldownMs = DEFAULT_NAVIGATION_COOLDOWN_MS) {
  const router = useRouter();
  return useMemo(
    () => guardRouter(router, navigationGuard, cooldownMs),
    [router, cooldownMs],
  );
}
