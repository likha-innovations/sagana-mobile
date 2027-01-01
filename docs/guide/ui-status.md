# UI & Feature Status

Machine list, detail, registration, settings, removal, batches, sensor history, and automation logs use authenticated barangay-scoped backend endpoints and Socket.IO updates.

Machine cards show available `latestReadings` regardless of batch status, and tapping a sensor tile scrolls to the sensors section in machine details. A vacant machine's detail screen links to its latest completed batch when available.

Machine REST requests use camelCase fields (`macAddress`, `wifiSsid`). Machine and batch objects use prefixed `id` values (`M...` and `CBYYMM...`).

**Wired** means the code calls a service or native module; it does not mean this audit tested that service on a physical device.

## Screen map

Paths below omit `.tsx` and are relative to `app/`.

| Screen / source | UI and behavior | Data / completion |
| --- | --- | --- |
| Sign-in · `(auth)/sign-in` | Email/password, Google sign-in, password visibility, errors, reset/account links | Clerk wired |
| Sign-up · `(auth)/sign-up` | Email -> OTP -> password -> name -> birthday/barangay; Google users complete missing profile details | Clerk, OTP resend, and barangay lookup wired |
| Reset password · `(auth)/forgot-password` | Email, OTP/resend, new password, completion state | Clerk wired |
| Auth fallback · `(auth)/uh-oh` | Recovery message and return to sign-in | Navigation only |
| Home · `(app)/(tabs)/index` | Greeting/location, five derived metrics, three recent completed batches, new batch and add-machine actions; machines sorted oldest first | Profile, barangay-scoped machines and batch metrics wired |
| Machines · `(app)/(tabs)/machines` | Flat tab root; machine cards, loading, pull-to-refresh; add-machine action when empty | Barangay-scoped machine list + live `latestReadings` |
| Machine detail · `(app)/machines/[id]` | Hoisted full-screen view; vacant/composting state, phase indicator, batch feedstocks, sensor cards, automation display, links to history/settings | Machine, batch, sensor, and Socket.IO updates wired |
| Machine settings · `(app)/machines/[id]/settings` | Rename, Wi-Fi re-provisioning, active-batch remove guard, machine removal (`ConfirmModal`) | Backend `PATCH/DELETE /machines/:id` + BLE Wi-Fi provisioning wired |
| Aeration settings · `(app)/machines/[id]/aeration-settings` | Custom cycle modal, mode selection, device twin sync via `AERATION_CONFIG` | Local cache + device twin REST/WS invalidation wired |
| Harvest / Collect · `(app)/machines/[id]/collect` | Linear actuator raise/drop commands, middle door safety interlock, batch finish/reject mutation | Firmware `LINEAR_ACTUATOR` commands + WebSocket telemetry sync wired |
| Automation logs · `(app)/machines/[id]/automation-logs` | All time by default; Today, last 7/31 days and custom ranges; retry/empty states | `GET /machines/:id/automation-logs` + `automation_log` Socket.IO event wired |
| Sensor history · `(app)/machines/[id]/sensors-history` | Latest recorded day; day/week/month/custom ranges and bounded navigation | Backend sensor history endpoint; missing intervals stay gaps |
| History · `(app)/(tabs)/history` | Flat tab root; batch ID search, committed date filters, newest-first completed rows | Completed batches from backend |
| Completed batch · `(app)/history/[batchId]` | Completion banner, duration/output, metadata, feedstock artwork, sensor/log links | Initial feedstock weights and final compost weight from backend |
| Batch sensors · `(app)/history/[batchId]/sensors-history` | Day/week/month/custom ranges, bounded date navigation | Batch-scoped backend readings; missing intervals stay gaps |
| Batch logs · `(app)/history/[batchId]/automation-logs` | All time/custom ranges; newest-first groups by local date | `GET /machines/:id/automation-logs` filtered by `batchId` |
| New batch · `(app)/batch/new` | Select machine -> confirm power -> feedstock weights (40–70 kg cap) -> transfer instructions -> success | Validates input and persists batch via backend |
| Add machine · `(app)/machine-registration/new` | Power instructions -> BLE auto-scan/connect -> Wi-Fi (SSID/QR scan) -> name -> backend registration + Bluetooth-off prompt | Native BLE (`use-bluetooth.ts`), Wi-Fi QR modal, and `POST /machines/register` wired |
| Account · `(app)/(tabs)/profile` | Profile, password or Google account, Settings, logout | Opens the dedicated Settings screen. |
| Settings · `(app)/settings` | In-app and push switches, Light/Dark and English/Tagalog choices | Saves via `/me/settings`. In-app controls foreground banners. Push delivery is pending. English and Tagalog cover Settings, Account, tabs, dashboard, history, machine and batch workflows, and account access. See [language coverage](#language-coverage). |
| Edit profile · `(app)/edit-profile` | Read/edit modes, name, birthday sheet, barangay sheet, save and discard confirmation | `GET/PATCH /me` |
| Change password · `(app)/change-password/` | `current-password` -> `new-password` -> `success` | Clerk wired |
| Not found · `+not-found` | Unknown-route fallback | Navigation only |

## Shared UI

Sensor history uses React Native Gifted Charts for the selected date range. Shared UI primitives live under `src/components/`:
- `auth/`: `FloatingInput`, OTP group, resend timer, password requirements, progress bar, birthday and policy sheets
- `dashboard/`: gradient metric cards and quick-action buttons
- `devices/`: machine cards, sensor cards/graphs, automation log cards, registration steps, `wifi-qr-scanner-modal.tsx`, `wifi-connecting-modal.tsx`
- `ui/`: `Button`, `Input`, `FloatingInput`, `Card`, `ConfirmModal`, `ErrorModal`, `StepTransition`, date-range picker, `Skeleton`, and toast
- `navigation/`: `BottomTabBar`

See [styling and spacing rules](/core/design-system) before adding another shared component.

## BLE handoff

1. Use an installed development client and compatible hardware. Expo Go does not include `react-native-ble-plx`.
2. Grant Bluetooth/location permissions and turn Bluetooth on. `use-bluetooth.ts` auto-scans when Bluetooth turns on, enforces a 10s connect timeout, cancels pending GATT connections on failure, and offers retry on scan errors.
3. Select the machine, enter Wi-Fi credentials, retrieve the current SSID, or scan a Wi-Fi QR code (`wifi-qr-scanner-modal.tsx`). If BLE drops during the Wi-Fi step, the wizard returns to the Connect step.
4. The hook writes a Base64-encoded `ssid,password` payload to the firmware characteristic without logging credentials, and `wifi-connecting-modal.tsx` tracks provisioning feedback.
5. Machine registration calls `POST /machines/register` via `useRegisterMachine()`. If writing the BLE friendly name fails or times out, registration still completes in the backend. On success, the screen prompts the user to turn off Bluetooth.

## Known limits for device QA

1. Power/transfer instructions still include placeholder illustrations.
2. Finish Batch persists completion without requiring a measured output weight; total compost omits batches without `finalWeight`.
3. Native visual comparison, Android back behavior, BLE permission denial/drop recovery, and live MQTT/Socket.IO flows require testing on a physical development client build.

TypeScript, the documentation build, and an Android JavaScript export (5,115 modules including all six feedstock images) pass. All 20 focused tests pass, including occupancy without telemetry, disconnected combinations, snapshot validation, separate weights, settings validation and unchanged Dashboard totals. Test-file ESLint passes; the existing configuration skips TS/TSX. No Android device is connected, so native visual comparison, keyboard behavior, accessibility scaling, and tap/back interactions remain pending. Web preview is unavailable without the existing missing react-native-web dependency.

## Appearance

Follow the [light and dark mode requirements](../core/design-system.md#light-and-dark-mode) for every new or edited screen and component.

Settings applies the account theme through Uniwind. Settings fades in a full-screen sun or moon for 120 ms, applies the theme under it, then reveals the updated screen over 180 ms. Reduced motion skips the overlay. The app returns to light mode on sign-out.

Use the semantic classes in `global.css` for surfaces and copy. Dashboard cards use `bg-metric` with `text-metric-value` and `text-metric-label`. Pairing notices and offline banners use `bg-info` and `border-info-border`. Use `text-brand-accent` for links and `bg-primary` for filled actions. Native props such as SVG strokes, chart labels and calendar colors use `useThemeColors()`.

The theme tests check native and CSS colors, original light fills and contrast on dark cards, notices and warnings. On a device, check Home metrics, Quick Actions, machine reconfiguration, offline banners, filters, calendars, alerts and sheets in both languages. Verify the transition in both directions, including reduced motion and a failed settings save. Native visual checks remain pending.

## Language coverage

Signed-in operators choose English or Tagalog under Account → Settings → Preferences. The settings query supplies the language. A failed save restores the previous selection. Sign-in also offers a session-only choice. Bundled i18next resources work without a translation service. Cold starts default to English until the saved preference loads.

Keep filter values, routes, validation rules, API fields, commands, machine states and measurements in their original form. Translate labels when rendering. The history tests exercise all date options and a language change with an open draft. The sensor card tests check both languages at 320, 360, 390, 412 and 430dp with normal and enlarged text settings.

Only recognized alert templates with matching data are localized. These include machine connectivity, high temperature, lid, door, floor and emergency-stop messages. Blower schedules, sprinkler targets, generic events and unrecognized messages retain their original wording. Legal copy and “Ready to harvest” await owner review. Safety terminology also needs operator review.

Native layout, screen readers, form focus and full machine command comparisons still need device QA. The automated layout checks inspect component properties and cannot verify native line breaks.
