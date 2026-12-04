---
trigger: always_on
description: Enforces useSafeRouter, guardRouter, usePressGuard, and project hooks in sagana-mobile to prevent stack and button spamming.
---

# Navigation, Interaction Guards & Project Hooks

## 1. Navigation (`useSafeRouter` / `guardRouter`)
- Always use `useSafeRouter()` from `@/hooks/use-safe-router` (or `@/hooks`) in screens and components instead of importing `useRouter` or `router` directly from `expo-router`.
- For non-React modules (e.g., `src/lib/notifications.ts`), wrap `router` with `guardRouter(router)` from `@/lib/navigation-guard`.
- Use `router.navigate(...)` (not `router.push(...)`) when switching to an existing tab route.
- Exception: Auth/onboarding `replace`-only redirect guards (`app/_layout.tsx`, `src/context/auth-context.tsx`, `app/(auth)/splash.tsx`, `app/(auth)/onboarding.tsx`, `app/(auth)/barangay-code.tsx`, `app/(auth)/sign-up.tsx`, `app/(auth)/uh-oh.tsx`) may keep `useRouter()` because `replace` is never throttled.

## 2. Buttons & Pressables (`Button` / `usePressGuard`)
- Prefer `<Button>` from `@/components/ui/button`, which enforces a built-in 450ms tap cooldown and synchronous async in-flight lock. Pass `cooldownMs={0}` only for intentional rapid-repeat controls (e.g., steppers).
- Wrap custom `<Pressable>` / card / icon `onPress` handlers that navigate, mutate, or open modals with `usePressGuard()` from `@/hooks/use-press-guard`.
- When a card contains nested pressables (e.g., `MachineCard` + sensor tiles), share a single `usePressGuard()` instance across parent and child handlers.

## 3. Project Hooks First
- Always use project hooks in `src/hooks/` (`useSafeRouter`, `usePressGuard`, `useDynamicLayout`, `useNetwork`, `useProfile`, `useMachines`, `useCompostBatches`, `useNotifications`, `useSocket`, `useBluetooth`) rather than calling raw `expo-router`, `NetInfo`, or low-level SDK APIs directly in screens.
- Keep pure guard/business logic in `src/lib/` free of runtime React Native/Expo imports (type-only imports only) so Node-based Jest tests can load them directly.
