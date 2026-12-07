---
trigger: always_on
description: Core mobile architecture rules for sagana-mobile covering folder structure, routing, auth, Zod validation, TanStack Query, typed networking, and Uniwind
---

# Mobile Architecture Rules (mobile-architect & auth-guardian)

## 1. Project Directory Structure
All client code inside `sagana-mobile/src/` must adhere strictly to the role-based flat-layered architecture:

```text
src/
├── api/                  # 🌐 STRICTLY REST API & HTTP CALLS
│   ├── client.ts         # Typed apiFetch wrapper around native fetch
│   ├── user.api.ts       # getProfile(), updateProfile()
│   ├── machine.api.ts    # Machine CRUD, telemetry & command endpoints
│   ├── batch.api.ts      # Compost batch lifecycle endpoints
│   ├── notifications.api.ts # Notification list, unread count & mark-read
│   ├── barangays.api.ts  # Barangay lookup & code validation
│   └── index.ts          # Barrel export for API endpoints
│
├── hooks/                # 🎣 ALL TANSTACK & REACT HOOKS
│   ├── use-profile.ts    # TanStack useQuery / useMutation calling userApi
│   ├── use-machines.ts   # TanStack useQuery / useMutation calling machineApi
│   ├── use-batches.ts    # Compost batch queries & mutations
│   ├── use-notifications.ts # Notification queries & mutations
│   ├── use-socket.ts     # WebSocket telemetry & notification subscription hook
│   ├── use-bluetooth.ts  # BLE scanning & pairing hook
│   ├── use-safe-router.ts # Guarded Expo Router wrapper (prevents stack spam)
│   ├── use-press-guard.ts # Cooldown + async in-flight lock for custom pressables
│   ├── use-layout.ts     # Dynamic safe-area, header, and tab-bar clearance metrics
│   ├── use-network.ts    # NetInfo connectivity state wrapper
│   └── index.ts          # Barrel export for hooks
│
├── components/           # 🎨 ALL VISUAL UI
│   ├── ui/               # Base primitives & shared screen/wizard components (Button, Input, Card, ConfirmModal, ErrorModal, EmptyState, LoadingScreen, SuccessScreen, StepTransition, ProgressBar, Skeleton)
│   ├── auth/             # Auth UI (floating-input, otp-input, password-requirements, policy-bottom-sheet)
│   ├── dashboard/        # Dashboard cards, quick actions & notification bell
│   ├── devices/          # Machine cards, sensor stats, trend graphs & Wi-Fi/BLE modals
│   ├── history/          # Shared HistoryHeader, HistoryState, date filters & history views
│   ├── navigation/       # App navigation (bottom-tab-bar.tsx)
│   └── notifications/    # Notification card items
│
├── context/              # 🔐 GLOBAL APP STATE MACHINES
│   └── auth-context.tsx  # Centralized AuthProvider & useAuthContext
│
├── dev/                  # 🛠️ DEV-ONLY UTILITIES
│   └── dev-shortcuts.ts  # useDevShortcuts() for __DEV__ deep-link route jumping (wired in app/_layout.tsx)
│
├── lib/                  # 🔌 HARDWARE DRIVERS, NATIVE SDKs & UTILITIES
│   ├── token-cache.ts    # SecureStore hardware persistence
│   ├── socket.ts         # Socket.IO client instance
│   ├── bluetooth.ts      # BLE manager (scanning/GATT)
│   ├── navigation-guard.ts # Pure navigation cooldown & guardRouter()
│   ├── press-guard.ts    # Pure press cooldown & async in-flight lock
│   ├── logger.ts         # Centralized scoped Logger (createLogger)
│   └── utils.ts          # cn() class helper
│
└── types/                # 📦 CENTRALIZED SCHEMAS & CONTRACTS
    ├── auth.ts           # Prisma User schema & form validators
    ├── api.ts            # ApiResponse<T>, ApiError
    ├── machine.ts        # IoT machine & telemetry models
    └── index.ts          # Barrel export: export * from '@/types'
```

## 2. Routing Hierarchy & Layout Groups
- Always use Expo Router layout groups:
  - `(auth)` for public authentication flows (`sign-in`, `sign-up`, `forgot-password`).
  - `(app)` for protected application routes (`(tabs)`: `index`, `machines`, `history`, `profile`).
- The root layout (`app/_layout.tsx`) must wrap all global providers in the following order:
  `GestureHandlerRootView` -> `ClerkProvider` -> `ClerkLoaded` -> `AuthProvider` -> `QueryClientProvider`.
- Use the route guard in `app/_layout.tsx` to automatically redirect unauthenticated users to `(auth)/sign-in` and authenticated users to `(app)/(tabs)`.
- Use `useSafeRouter()` from `@/hooks/use-safe-router` (or `guardRouter()` outside React) instead of raw `useRouter()`/`router` from `expo-router` for all interactive navigation, and use `router.navigate()` for tab switches.

## 3. Centralized Authentication (`AuthContext`)
- All authentication actions (`signIn`, `signUp`, `verifyEmail`, `signInWithGoogle`, `resetPassword`, `signOut`) must be consumed via `useAuthContext()` from `@/context/auth-context`.
- Never call low-level Clerk hooks directly in UI screens.
- Persist Clerk JWT tokens in hardware-encrypted storage using `expo-secure-store` via `src/lib/token-cache.ts`.
- Normalized user profile (`user` in `AuthContext`) must mirror the backend Prisma `model User` (`id`, `fullName`, `email`, `contactNumber`, `location`).

## 4. Centralized Types & Zod-First Validation
- All data models, payload contracts, and form schemas must live in **`src/types/`**:
  - `src/types/auth.ts`: Zod schemas (`userSchema`, `signInSchema`, `signUpSchema`, `updateProfileSchema`) and inferred TypeScript types (`User`, `SignInInput`, `SignUpInput`).
  - `src/types/api.ts`: Standard response envelopes (`ApiResponse<T>`, `ApiErrorResponse`, `ApiError`).
  - `src/types/device.ts`: IoT telemetry and device models.
  - `src/types/index.ts`: Barrel export for all types.
- **Single Source of Truth**: Define runtime validation with Zod first, and infer TypeScript types using `z.infer<typeof schema>`. Never duplicate type definitions.

## 5. Server State Management (TanStack Query v5)
- All server data interactions must use `@tanstack/react-query` v5 in `src/hooks/`:
  - `useQuery` for reads and polling (calling `src/api/`).
  - `useMutation` for writes and form submissions (calling `src/api/`).
- Never use raw `useState` + `useEffect` for network data fetching.
- Organize query keys into structured factory objects (e.g. `userKeys = { all: ['user'], profile: () => ['user', 'profile'] }`).
- Invalidate appropriate query caches on mutation success.

## 6. Zero Axios & Typed Native Fetch Wrapper
- All network calls must use `apiFetch<T>()` in `src/api/client.ts`.
- Axios is strictly banned.
- `apiFetch<T>()` must automatically:
  - Unwrap `{ success: true, data: T, timestamp: string }` and return `T`.
  - Throw a structured `ApiError(statusCode, message)` on failure.
  - Inject `Authorization: Bearer <clerk_jwt>` on authenticated requests.

## 7. Styling & Design System (Uniwind)
- Style exclusively using Uniwind utility classes (`className` prop) and semantic theme tokens in `global.css`.
- Use `@rn-primitives` in `src/components/ui/` for core primitives (`Button`, `Input`, `Card`, etc.) with `cva` variants.
- Icons must strictly come from **`lucide-react-native`**.
- Safe area handling must strictly use the **`useSafeAreaInsets()`** hook (legacy `<SafeAreaView>` is banned).

## 8. Centralized Logging & Telemetry
- All application events, auth flows, navigation transitions, and network errors must be logged via `Logger` (`createLogger`) in `src/lib/logger.ts`.
- Format all log timestamps in `Asia/Manila` timezone.
- Never leave raw `console.log` statements in production code.
