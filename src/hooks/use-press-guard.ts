import { useCallback, useRef } from 'react';
import { createPressGuard, DEFAULT_PRESS_COOLDOWN_MS } from '@/lib/press-guard';

export function usePressGuard(cooldownMs = DEFAULT_PRESS_COOLDOWN_MS) {
  const guardRef = useRef<ReturnType<typeof createPressGuard> | null>(null);
  if (!guardRef.current) {
    guardRef.current = createPressGuard({ cooldownMs });
  }

  return useCallback(
    <Args extends unknown[]>(fn?: (...args: Args) => unknown) =>
      (...args: Args) => {
        if (!fn) return;
        guardRef.current?.run(() => fn(...args), cooldownMs);
      },
    [cooldownMs],
  );
}
