export const DEFAULT_PRESS_COOLDOWN_MS = 450;

export interface PressGuardOptions {
  cooldownMs?: number;
  now?: () => number;
}

export interface PressGuard {
  run: (fn: () => unknown, overrideCooldownMs?: number) => boolean;
  isBusy: () => boolean;
  reset: () => void;
}

export function createPressGuard(options?: PressGuardOptions): PressGuard {
  const defaultCooldownMs = options?.cooldownMs ?? DEFAULT_PRESS_COOLDOWN_MS;
  const now = options?.now ?? Date.now;

  let lastPressAt = -Infinity;
  let inFlight = false;

  const clearInFlight = () => {
    inFlight = false;
  };

  return {
    run(fn: () => unknown, overrideCooldownMs?: number): boolean {
      if (inFlight) return false;

      const limit = overrideCooldownMs ?? defaultCooldownMs;
      const current = now();
      if (limit > 0 && current - lastPressAt < limit) {
        return false;
      }

      lastPressAt = current;
      const result = fn();

      if (
        result != null &&
        (typeof result === 'object' || typeof result === 'function') &&
        typeof (result as PromiseLike<unknown>).then === 'function'
      ) {
        inFlight = true;
        (result as PromiseLike<unknown>).then(clearInFlight, clearInFlight);
      }

      return true;
    },
    isBusy(): boolean {
      return inFlight;
    },
    reset(): void {
      lastPressAt = -Infinity;
      inFlight = false;
    },
  };
}
