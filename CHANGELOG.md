# Changelog

All notable changes to the SAGANA Mobile application will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.8.0](https://github.com/likha-innovations/sagana-mobile/compare/v1.7.0...v1.8.0) (2026-12-19)


### Added

* **machines:** display cooling ETA and harvest-ready prediction state ([0b747e7](https://github.com/likha-innovations/sagana-mobile/commit/0b747e765a3087cc8bcb138ab59bdeb50d27669e))
* **machines:** display cooling ETA and harvest-ready prediction state ([2cd8481](https://github.com/likha-innovations/sagana-mobile/commit/2cd8481d76e46d55f5e647b2ae64c4cf758c6c5d))

## [1.7.0](https://github.com/likha-innovations/sagana-mobile/compare/v1.6.3...v1.7.0) (2026-12-18)


### Added

* **profile:** display live app version in account screen ([7b1875a](https://github.com/likha-innovations/sagana-mobile/commit/7b1875a9c757ed4f2906986b638a0eeb686219af))
* **profile:** display live app version in account screen ([c8f9aa7](https://github.com/likha-innovations/sagana-mobile/commit/c8f9aa786f492267a9780a5c45f3a1b935b70de7))

## [1.6.3](https://github.com/likha-innovations/sagana-mobile/compare/v1.6.2...v1.6.3) (2026-12-18)


### Fixed

* **auth:** sign out deleted accounts instead of showing offline banner ([887508d](https://github.com/likha-innovations/sagana-mobile/commit/887508d67e269af837bc921dc706b20d62b9a8fe))
* **auth:** sign out deleted accounts instead of showing offline banner ([0f5faf6](https://github.com/likha-innovations/sagana-mobile/commit/0f5faf61adf3222d2155fcf6853e1621bff77e66))
* **auth:** sign out deleted accounts instead of showing offline banner ([32b8272](https://github.com/likha-innovations/sagana-mobile/commit/32b8272e8c5c92140797adc9bae98fe8b60e5aaf))

## [1.6.2](https://github.com/likha-innovations/sagana-mobile/compare/v1.6.1...v1.6.2) (2026-12-15)


### Fixed

* **ci:** remove conflicting --environment flag from eas fingerprint ([25e210d](https://github.com/likha-innovations/sagana-mobile/commit/25e210d5bba28e9bf6099d0d35fc4746726421cb))
* **ci:** remove conflicting --environment flag from eas fingerprint ([4342991](https://github.com/likha-innovations/sagana-mobile/commit/434299185d7de674abe43b448a7c9f9e455d02c8))

## [1.6.1](https://github.com/likha-innovations/sagana-mobile/compare/v1.6.0...v1.6.1) (2026-12-15)


### Fixed

* **ci:** align EAS OTA fingerprint and add top OTA release banner ([ebed232](https://github.com/likha-innovations/sagana-mobile/commit/ebed232fe5d0e14430d33e7dd89508e5dd6f04b0))
* **ci:** align EAS OTA fingerprint and add top OTA release banner ([d629f66](https://github.com/likha-innovations/sagana-mobile/commit/d629f666cc5dbe1ac3e08eb9c4f9e241ce8ba452))

## [1.6.0](https://github.com/likha-innovations/sagana-mobile/compare/v1.5.1...v1.6.0) (2026-12-15)


### Added

* offline banner, card placeholders, and pull-to-refresh ([6a2a519](https://github.com/likha-innovations/sagana-mobile/commit/6a2a519417784237e783146431e6932b9aa18783))
* **ui:** add offline banner, card placeholders, and pull-to-refresh ([cc9976c](https://github.com/likha-innovations/sagana-mobile/commit/cc9976c44ef2cbfdd86e9ded5b6905b3e60c6b19))
* **ui:** add shared pull-to-refresh across main tabs ([8504f16](https://github.com/likha-innovations/sagana-mobile/commit/8504f16b094ae7126e98aea011c8171fed1d19cf))
* **ui:** preserve tab cards offline with -- placeholders ([f2bba80](https://github.com/likha-innovations/sagana-mobile/commit/f2bba8043e8157a90ede26e25da78fe81a3b5a65))
* **ui:** replace blocking offline overlay with top OfflineBanner ([8c73e0c](https://github.com/likha-innovations/sagana-mobile/commit/8c73e0c8740b05d5cc9abb6de7268e11e7c91f8b))


### Fixed

* **auth:** prevent black screen on offline launch with Clerk cache ([60f7d9d](https://github.com/likha-innovations/sagana-mobile/commit/60f7d9d92280e847c07c915abaa7c5499163e3ae))

## [1.5.1](https://github.com/likha-innovations/sagana-mobile/compare/v1.5.0...v1.5.1) (2026-12-14)


### Fixed

* **auth:** use active app scheme for Google SSO redirect ([379f509](https://github.com/likha-innovations/sagana-mobile/commit/379f50938bfe937ead187b9b92937d67ef9dbd60))

## [1.5.0] - 2026-12-11

### Added
- **Sentry Monitoring (#128, #135)**: Integrated `@sentry/react-native` for Expo crash and performance monitoring and allowed the `@sentry/cli` build script in `pnpm-workspace`.
- **Automation Log Pagination & Batch Filtering (#150)**: Added 25-item infinite-scroll pagination for machine and batch automation logs with date and batch query filters.
- **Collection Offline Safety & Keep-Awake (#150)**: Disabled Finish/Collect and Reject Batch actions when a machine is offline, added lazy-loaded `expo-keep-awake` while the floor is moving or raised, enforced floor-lowered gating before batch completion, and added 5s collection heartbeats.
- **Linear Actuator & Collection Flow (#73, #77)**: Added manual linear actuator override, middle-door safety interlock, uninterruptible 18s stroke lock, hardware floor-state sync, 4s command acknowledgment timeout, and live `COLLECTION_MODE` firmware sync.
- **Aeration Settings & Live Countdown (#73)**: Added aeration settings screen and custom cycle modal with `AERATION_CONFIG` firmware dispatch, device twin sync, 5s overview polling, server-time clock-skew compensation, and offline pause state.
- **Wi-Fi QR Code Scanner (#73, #77)**: Added QR scanner to machine registration and Wi-Fi settings supporting standard, router-sticker (`<SSID> <PASSWORD>`), JSON, and multiline formats with auto-submit.
- **Directional Navigation Transitions (#117)**: Added directional back/next transitions across navigation stacks and multi-step wizards.
- **Reusable UI & Mascot States (#73, #101, #114)**: Added reusable `SuccessScreen`, mascot illustrations for empty/milestone/hardware prompts, `FloatingInput` in registration, Turn off Bluetooth prompt, active-batch remove warning, and tap-to-scroll from `MachineCard` sensor tiles.
- **User First & Last Name Support (#121)**: Added `firstName` and `lastName` to `User` schema, auth context, edit-profile, and greetings.

### Changed
- **BREAKING (#120, #122, #124)**: Removed `userId` from batch and notification contracts and dropped legacy `fullName` from Clerk `unsafeMetadata`.
- **Navigation Architecture (#66, #73)**: Hoisted detail screens out of `(tabs)` and flattened tab roots.
- **Design System & Typography (#73, #76, #116)**: Migrated arbitrary pixel classes to 100% native Tailwind semantic tokens, enforced `Spotify Mix` font across inputs and placeholders, and aligned machine cards, collect screen, aeration modal, and Wi-Fi QR layouts with Figma.
- **Machine Registration & Sorting (#114)**: Registered machine immediately after the Wi-Fi step (renaming on the name step), sorted newest machines first, and prioritized online available machines in the batch picker.
- **Notification Filtering (#73)**: Isolated routine automation logs to the machine settings view with updated icons.
- **Android Config (#126)**: Dropped unused `RECORD_AUDIO` permission and gitignored `google-services.json`.
- **Documentation (#118, #123)**: Synced VitePress docs with hoisted navigation, auth profile (`firstName`/`lastName`), and updated backend contracts.
- **Dashboard Filtering & Card Sorting (#135, #140)**: Filtered active machines, prioritized important batch and machine cards on the dashboard, and aligned vacant/offline machine cards and empty states with Figma.
- **User Schema Cleanup (#151)**: Removed unused `verificationStatus` from `userSchema`.

### Fixed
- **Navigation & Tap Spam Prevention (#125)**: Guarded stack navigation and action buttons against rapid duplicate taps.
- **Auth & OTP Flows (#73, #101, #115)**: Fixed OTP resend, enforced numeric dialpad and autofill on OTP fields, aligned sign-up password rules with change-password, wrapped change-password screens in `ScrollView`, decoupled signed-in auth guard from onboarding check, and prevented premature redirect from sign-up success.
- **BLE & Wi-Fi Provisioning (#73, #114)**: Added `NEARBY_WIFI_DEVICES` for Android 13+ SSID reading, 10s GATT connect timeout, auto-scan on Bluetooth enable/drop, retry on scan errors, disconnect redirect back to Connect step, and cleared stale connected state.
- **Batch & Telemetry State (#114, #115)**: Enforced 40–70 kg feedstock cap, cleared cached `latestReadings` when a batch finishes, reset floor state immediately on `actuator_stopped`, and prevented telemetry from clobbering lowered floor state.
- **UI & Input Polish (#114)**: Fixed `FloatingInput` focus/blur state, Android keyboard-avoiding padding on aeration modal, offline sensor dimming/warning styles, and first onboarding Lottie asset.
- **Auth & Input Guards (#136, #137, #138, #149)**: Locked sign-up fields while submitting, blocked emojis in password fields, enforced text input `maxLength` and label ellipsis, prevented account enumeration on forgot-password, and normalized wrong OTP error messages.
- **Navigation, BLE & Telemetry Recovery (#139, #150)**: Prevented spammable navigation stacking across screens, closed `WifiConnectingModal` cleanly on mid-provisioning BLE disconnect, added machine-scoped telemetry/door socket caching, and switched live temperature averaging to probe-only readings.

---

## [1.4.0] - 2026-11-18

### Added
- **Interactive Onboarding Walkthrough**: 6-slide onboarding flow matching Figma (Node 1351:1181) featuring dotLottie mascot animations, dynamic viewport scaling, and skip/back navigation.
- **First-Launch & Auth Gating**: Persistent first-launch check via `expo-secure-store`; automatically routes new unauthenticated users to onboarding while bypassing for returning users and signed-in operators.
- **Brand Splash Screen Flow**: Full 148° gradient (`#404D0A` to `#CEFF00`) animated splash screen (`(auth)/splash`) with breathing `sagana_logo_cream` icon, plus cold-boot OS splash alignment in `app.json`.
- **Network & Offline Connectivity**:
  - Wired `@react-native-community/netinfo` to TanStack Query's `onlineManager` to automatically pause and resume queries during connectivity changes without UI errors.
  - Added reusable `useNetwork` hook (`@/hooks`) for offline state detection.
- **Hardware Machine Discovery**: Added `android.permission.BLUETOOTH_SCAN` in `app.json` for reliable BLE device pairing on Android 12+.
- Historical batch sensor graphs with custom date range and interval filters.
- Batch detail screens linking machine occupancy directly to composting progress.

### Changed
- Reused core `ProgressBar` from `@/components/auth` for the onboarding top navigation, maintaining a single source of truth for segmented progress indicators.
- Pruned unused `react-native-keyboard-controller` dependency and config plugin.

### Fixed
- **Android Adaptive Icon Safe Zone**: Generated padded 1024×1024 `adaptive-icon.png` centered in the 512px safe zone, resolving icon clipping and blown-up scale across Android squircle/round launchers.
- Added image fallback handling and visual asset mappings for feedstock grid cards.
- Improved loading skeletons and error modal recovery states.

---

## [1.3.0] - 2026-11-03

### Changed
- **BREAKING**: Standardized all machine domain models and mutation payloads to `camelCase` (`macAddress`, `wifiSsid`, `barangayId`, `createdAt`, `lastSeen`, `removedAt`).
- Removed redundant intermediate `toMachine` adapter layer; machine queries now parse backend API responses directly with `machineSchema`.
- Updated `useUpdateMachineWifi` and `useRegisterMachine` mutations to send `camelCase` payloads matching backend DTOs.
- Updated `useSocket` listeners to patch TanStack query cache directly using canonical camelCase keys.

### Fixed
- Added `inactive` state to `machineStatusSchema` enum to prevent client crashes when reading soft-deleted machines.
- Corrected MQTT command response interface property from `deviceId` to `macAddress`.

---

## [1.2.0] - 2026-10-25

### Added
- **Real-Time Telemetry & Status Sync**: `useSocket` hook subscribing to Socket.IO `/telemetry` gateway for 0ms UI updates on machine connectivity.
- Enforced pure WebSocket transport (`transports: ['websocket']`) for stable background socket connections in React Native.
- Machine settings screen (`machines/[id]/settings`) supporting in-app machine renaming and Wi-Fi credential updates.
- Live feedstock catalog integration using `useFeedstocks` query with 1-hour stale cache.

### Fixed
- Handled offline status fallbacks when hardware disconnects unexpectedly.

---

## [1.1.0] - 2026-10-18

### Added
- **BLE Hardware Provisioning**: 5-step machine registration flow (`TurnOnStep`, `ConnectStep`, `WifiCredentialsStep`, `NameMachineStep`, `SuccessStep`).
- Automatic GATT MTU negotiation (512 bytes) preventing packet truncation on notification receipts.
- Hardware handshake verification: writes Base64 credentials and listens for `SUCCESS,<MAC>` notifications on `BLE_NOTIFY_CHARACTERISTIC_UUID`.
- Post-provisioning backend registration binding the physical machine MAC address to the user's barangay.

### Fixed
- Gracefully handled BLE name-write disconnects when the ESP32 shuts down its BLE radio after saving to NVS.

---

## [1.0.0] - 2026-10-06

### Added
- **Foundation**: Expo SDK 57, React Native 0.86, React 19, and Expo Router file-based navigation.
- **Design System**: Uniwind (Tailwind CSS v4 engine), Figma-aligned theme tokens, and custom SVG icons.
- **Authentication**: Multi-step registration, email verification code input, password reset, and Clerk authentication integration.
- **Networking**: Typed `apiFetch` wrapper with automatic Clerk JWT injection, structured `ApiError` handling, and response unwrapping.
- **Logging**: Scoped `createLogger` utility with timestamps formatted in `Asia/Manila` timezone.
