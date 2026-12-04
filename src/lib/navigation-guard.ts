import type { router as expoRouter } from 'expo-router';

type Router = typeof expoRouter;

export const DEFAULT_NAVIGATION_COOLDOWN_MS = 500;

export interface NavigationGuard {
  tryAcquire: (overrideCooldownMs?: number) => boolean;
  stamp: () => void;
  reset: () => void;
}

export function createNavigationGuard(
  cooldownMs = DEFAULT_NAVIGATION_COOLDOWN_MS,
  now: () => number = Date.now,
): NavigationGuard {
  let lastNavigationAt = -Infinity;

  return {
    tryAcquire(overrideCooldownMs?: number): boolean {
      const limit = overrideCooldownMs ?? cooldownMs;
      const current = now();
      if (limit > 0 && current - lastNavigationAt < limit) {
        return false;
      }
      lastNavigationAt = current;
      return true;
    },
    stamp(): void {
      lastNavigationAt = now();
    },
    reset(): void {
      lastNavigationAt = -Infinity;
    },
  };
}

export const navigationGuard = createNavigationGuard();

export function guardRouter<
  T extends Partial<Router> & Pick<Router, 'push' | 'back'>,
>(
  router: T,
  guard: NavigationGuard = navigationGuard,
  cooldownMs?: number,
): T {
  return {
    ...router,
    push: ((...args: Parameters<Router['push']>) => {
      if (!guard.tryAcquire(cooldownMs)) return;
      return router.push(...args);
    }) as T['push'],
    navigate: ((...args: Parameters<Router['navigate']>) => {
      if (!guard.tryAcquire(cooldownMs)) return;
      return router.navigate?.(...args);
    }) as T['navigate'],
    back: (() => {
      if (!guard.tryAcquire(cooldownMs)) return;
      return router.back();
    }) as T['back'],
    dismiss: ((...args: Parameters<Router['dismiss']>) => {
      if (!guard.tryAcquire(cooldownMs)) return;
      return router.dismiss?.(...args);
    }) as T['dismiss'],
    replace: ((...args: Parameters<Router['replace']>) => {
      guard.stamp();
      return router.replace?.(...args);
    }) as T['replace'],
  };
}
