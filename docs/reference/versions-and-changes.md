# Versions & Repository Changes

Audited on **3 December 2026**, at mobile commit **`3c1b1b3`**. Versions below come from checked-in configuration; no remote release or installed APK was verified.

## Current versions

| Item | Declared version / behavior |
| --- | --- |
| App | `package.json` and `app.json`: **1.3.0** |
| Expo / Router | `~57.0.31` / `~57.0.29` |
| React / React Native | `19.2.3` / `0.86.3` |
| TypeScript | `~6.0.3` |
| Uniwind / Tailwind | `^1.11.0` / `^4.3.3` |
| Clerk / TanStack Query | `^4.4.0` / `^5.101.4` |
| VitePress | `^1.6.3` |
| CI Node / pnpm | `24.13.0` / `12.11.2` |

These are manifest constraints, not a list of exact installed versions. `pnpm-lock.yaml` records resolved dependencies. `package.json` has no `packageManager` pin; EAS profiles have no Node/pnpm overrides. See [toolchain migration status](/guide/team-setup).

## Recent changes

Commit links identify the source changes, not release tags.

| Commit | Change collaborators need to know |
| --- | --- |
| [`2f15168`](https://github.com/likha-innovations/sagana-mobile/commit/2f15168) | Dropped legacy `fullName` writes from Clerk `unsafeMetadata` in `AuthProvider`. |
| [`6201d7f`](https://github.com/likha-innovations/sagana-mobile/commit/6201d7f), [`e5c16d9`](https://github.com/likha-innovations/sagana-mobile/commit/e5c16d9) | Added `firstName` and `lastName` to `userSchema` / `AuthProvider`; updated `edit-profile.tsx` (`splitName`) and dashboard greeting to read them directly. |
| [`4faf9a8`](https://github.com/likha-innovations/sagana-mobile/commit/4faf9a8) | Removed `userId` from `compostBatchSchema`, `NotificationItem`, and `data.json` fixtures to match backend schema. |
| [`3dfef2f`](https://github.com/likha-innovations/sagana-mobile/commit/3dfef2f) | Added directional `StepTransition` animations across auth, batch, and machine-registration wizards. |
| [`6b390bd`](https://github.com/likha-innovations/sagana-mobile/commit/6b390bd) | Fixed OTP resend handling, enforced 40–70 kg feedstock cap on new batches, and hardened machine sorting. |
| [`d9340cb`](https://github.com/likha/sagana-mobile/commit/d9340cb) | Added `wifi-connecting-modal.tsx`, nested `latestReadings.details` sensor placement, and updated batch IDs. |
| [`75e69b6`](https://github.com/likha-innovations/sagana-mobile/commit/75e69b6), [`9989e1c`](https://github.com/likha-innovations/sagana-mobile/commit/9989e1c) | Added Wi-Fi QR scanner flow, Connection Failed modal, and active-batch remove guard in machine settings. |
| [`64e1cf6`](https://github.com/likha-innovations/sagana-mobile/commit/64e1cf6), [`9e03e9e`](https://github.com/likha-innovations/sagana-mobile/commit/9e03e9e) | Tapping a sensor tile scrolls to sensors in machine details; added "Turn off Bluetooth" prompt after registration. |
| [`7bc7a5b`](https://github.com/likha-innovations/sagana-mobile/commit/7bc7a5b), [`ae9ea86`](https://github.com/likha-innovations/sagana-mobile/commit/ae9ea86), [`3036118`](https://github.com/likha-innovations/sagana-mobile/commit/3036118) | Added BLE auto-scan on Bluetooth enable, 10s connect timeout, GATT cleanup on failure, and auto-return on BLE drop. |
| [`68a8511`](https://github.com/likha-innovations/sagana-mobile/commit/68a8511) | Hoisted detail screens (`machines/[id].tsx`, `history/[batchId].tsx`, and child routes) out of `(tabs)` into the `(app)` root stack, flattened tab roots (`machines.tsx`, `history.tsx`), removed unsupported `popToTopOnBlur: true`, and added safe fallback back navigation (`#66`). |
| [`c974854`](https://github.com/likha-innovations/sagana-mobile/commit/c974854) | Standardized 264x264 Lottie success screens with fallback mascot graphic across Sign-Up, Forgot Password, Change Password, and Batch Creation (`#67`). |
| [`48d7829`](https://github.com/likha-innovations/sagana-mobile/commit/48d7829) | Implemented Aeration Settings screen with custom cycle modal and Linear Actuator manual collection flow with middle-door safety interlock (`#65`). |
| [`3c74745`](https://github.com/likha-innovations/sagana-mobile/commit/3c74745) | Updated Expo packages to compatible `~57.0.31` set. |
| [`216ac08`](https://github.com/likha-innovations/sagana-mobile/commit/216ac08) | Machine registration gracefully handles BLE friendly name write failure and completes backend registration. |
| [`8306de3`](https://github.com/likha-innovations/sagana-mobile/commit/8306de3) | Handle `machine_added` Socket.IO event for real-time list sync in TanStack Query. |
| [`382ff6a`](https://github.com/likha-innovations/sagana-mobile/commit/382ff6a) | Handle `machine_updated` and `machine_removed` Socket.IO events for instantaneous cache mutations. |
| [`4e183b1`](https://github.com/likha-innovations/sagana-mobile/commit/4e183b1) | Enforce pure `websocket` transport in `socket.ts` for React Native stability. |
| [`2145d01`](https://github.com/likha-innovations/sagana-mobile/commit/2145d01) | Update latest sensor readings in cache on telemetry socket event. |
| [`9c5bdb9`](https://github.com/likha-innovations/sagana-mobile/commit/9c5bdb9) | Wire real-time machine status updates (`active` vs `offline`) from Socket.IO `status` events. |
| [`b8368a2`](https://github.com/likha-innovations/sagana-mobile/commit/b8368a2) | Machine settings and BLE re-provisioning flow support. |
| [`38b132d`](https://github.com/likha-innovations/sagana-mobile/commit/38b132d) | Edit profile formats birthday values and uses `BirthdayBottomSheet`. |
| [`7afafdf`](https://github.com/likha-innovations/sagana-mobile/commit/7afafdf), [`2aa087c`](https://github.com/likha-innovations/sagana-mobile/commit/2aa087c) | NativeWind replaced by Uniwind; Metro/CSS integration and type declarations changed. |
| [`77d3240`](https://github.com/likha-innovations/sagana-mobile/commit/77d3240) | App 1.3.0; notification dependency, plugin and permission added. Runtime delivery remains unwired. |
| [`76f603c`](https://github.com/likha-innovations/sagana-mobile/commit/76f603c) | Package version became 1.2.0 while Expo app version was still 1.1.0. Current files now agree at 1.3.0. |
| [`a550d5f`](https://github.com/likha-innovations/sagana-mobile/commit/a550d5f), [`d971348`](https://github.com/likha-innovations/sagana-mobile/commit/d971348) | PR quality workflow and clean-checkout typechecking support. |
| [`a2e22cd`](https://github.com/likha-innovations/sagana-mobile/commit/a2e22cd) | Navigation component renamed to `BottomTabBar`. |
| [`b24840e`](https://github.com/likha-innovations/sagana-mobile/commit/b24840e), [`7280aef`](https://github.com/likha-innovations/sagana-mobile/commit/7280aef) | Machine registration UI, BLE discovery/connection and Wi-Fi SSID autofill. |
| [`f18ea96`](https://github.com/likha-innovations/sagana-mobile/commit/f18ea96), [`6c5421c`](https://github.com/likha-innovations/sagana-mobile/commit/6c5421c) | Registration route renamed to `machine-registration`; Home shows active machines and links to registration. |
| [`f4394c7`](https://github.com/likha-innovations/sagana-mobile/commit/f4394c7) | Finish Batch confirmation UI and gradient button styling; finishing still lacks a mutation. |
| [`fce6f51`](https://github.com/likha-innovations/sagana-mobile/commit/fce6f51), [`d67c239`](https://github.com/likha-innovations/sagana-mobile/commit/d67c239) | Date-range UI and mock history/log filtering. See the [remaining limits](/guide/ui-status#known-limits-for-demos-and-qa). |
| [`b974fc7`](https://github.com/likha-innovations/sagana-mobile/commit/b974fc7), [`27ce618`](https://github.com/likha-innovations/sagana-mobile/commit/27ce618), [`4501819`](https://github.com/likha-innovations/sagana-mobile/commit/4501819) | Machine/batch domains split from device types; hooks and UI updated to those models. |

No local Git tags were present during this audit. Commit messages containing version numbers are not evidence of a published release.

## EAS profiles and versioning

| Profile | Checked-in configuration |
| --- | --- |
| `development` | Development client, internal distribution, Android APK |
| `preview` | Internal distribution |
| `production` | `autoIncrement: true` |

`eas.json` requires EAS CLI `>= 22.0.0` and uses `appVersionSource: remote`. Neither `android.versionCode` nor `ios.buildNumber` is declared in `app.json`; confirm native build numbers from EAS/build records. Do not infer them from `1.3.0`.

For the next release:

1. Keep the intended user-facing version aligned in `package.json` and `app.json`.
2. Review native dependency/plugin/permission changes and rebuild the development client when needed.
3. Run the checks in [team setup](/guide/team-setup), then record the commit, app version, native build numbers, profile, build link and device checks.
4. Update this page with verified changes and remaining gaps. Treat release tagging as a team decision; this audit did not create a tag or submit a build.
