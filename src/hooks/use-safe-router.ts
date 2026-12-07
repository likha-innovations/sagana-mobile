import { useMemo, useRef } from 'react';
import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import {
  DEFAULT_NAVIGATION_COOLDOWN_MS,
  guardRouter,
  navigationGuard,
  resolveHrefKey,
} from '@/lib/navigation-guard';

export function useSafeRouter(cooldownMs = DEFAULT_NAVIGATION_COOLDOWN_MS) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useGlobalSearchParams();

  const currentHrefRef = useRef('');
  currentHrefRef.current = resolveHrefKey({ pathname, params });

  return useMemo(
    () =>
      guardRouter(
        router,
        navigationGuard,
        cooldownMs,
        () => currentHrefRef.current,
      ),
    [router, cooldownMs],
  );
}
