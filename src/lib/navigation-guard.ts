import type { router as expoRouter } from 'expo-router';

type Router = typeof expoRouter;

export const DEFAULT_NAVIGATION_COOLDOWN_MS = 800;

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

type HrefInput =
  | string
  | { pathname?: string; params?: Record<string, unknown> };

// ponytail: normalize href + params so /machines/1 and /machines/2 don't collide
export function resolveHrefKey(href: HrefInput): string {
  if (typeof href === 'string') {
    const [path, query = ''] = href.split('?');
    if (!query) return path;
    const sorted = query.split('&').filter(Boolean).sort().join('&');
    return sorted ? `${path}?${sorted}` : path;
  }

  let path = href.pathname ?? '';
  const remaining: string[] = [];
  const params = href.params ?? {};

  for (const key of Object.keys(params).sort()) {
    const val = params[key];
    if (val == null) continue;
    const str = Array.isArray(val) ? val.join(',') : String(val);
    const token = `[${key}]`;
    if (path.includes(token)) {
      path = path.replace(token, str);
    } else {
      remaining.push(`${key}=${str}`);
    }
  }

  return remaining.length ? `${path}?${remaining.join('&')}` : path;
}

export function guardRouter<
  T extends Partial<Router> & Pick<Router, 'push' | 'back'>,
>(
  router: T,
  guard: NavigationGuard = navigationGuard,
  cooldownMs?: number,
  getCurrentHref?: () => string,
): T {
  return {
    ...router,
    push: ((...args: Parameters<Router['push']>) => {
      if (getCurrentHref) {
        const target = resolveHrefKey(args[0] as HrefInput);
        if (target && target === getCurrentHref()) return;
      }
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
