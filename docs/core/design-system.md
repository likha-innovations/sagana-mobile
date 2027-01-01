# Design System & Uniwind

The app uses **Uniwind + Tailwind CSS v4** and local **Spotify Mix** fonts.

## Styling entry points

| File | Responsibility |
| --- | --- |
| `global.css` | Imports `tailwindcss` and `uniwind`; defines theme colors and font utilities |
| `metro.config.js` | Wraps Expo's Metro config with `withUniwindConfig`, using `global.css` and generating `src/uniwind-types.d.ts` |
| `babel.config.js` | Uses `babel-preset-expo` |
| `uniwind-env.d.ts` | References `uniwind/types` and declares CSS modules |
| `src/constants/colors.ts` | Base palette, sensor colors and gradients |
| `src/hooks/use-theme-colors.ts` | Theme-aware native color props for icons, charts, sheets and gradients |
| `src/constants/layout.ts` + `src/hooks/use-layout.ts` | Shared layout dimensions and safe-area offsets |
| `app/_layout.tsx` | Imports CSS and loads bundled font files before rendering |

## Light and dark mode

**Every new or modified screen and component must support both themes.** Settings applies the signed-in user's preference through Uniwind. Let the existing theme binding drive the UI. Do not add a screen-level theme store, read the OS scheme to pick colors or hardcode hex values in components.

### Choose tokens by purpose

Reuse the existing classes in `global.css`. Pair each surface with its intended text color. For example, links and filled buttons use different greens in dark mode.

| Purpose | Surface and border | Content |
| --- | --- | --- |
| Screen | `bg-background` | `text-foreground`, `text-muted-foreground` |
| Card | `bg-card border border-border` | `text-card-foreground` |
| Primary button | `bg-primary` | `text-primary-foreground` |
| Secondary button | `bg-secondary` | `text-secondary-foreground` |
| Link or inline action | Parent surface | `text-brand-accent` |
| Dashboard metric | `bg-metric` | `text-metric-value`, `text-metric-label` |
| Information banner | `bg-info border border-info-border` | `text-info-foreground` |
| Selected row | `bg-selection` | `text-foreground` |
| Warning | `bg-warning-surface border border-warning-border` | `text-warning-title`, `text-warning-copy` |
| Form error | Existing form surface | `text-error-text` |
| Loading placeholder | `bg-skeleton` | No text |

### Native colors

For props such as `color`, `placeholderTextColor`, `tintColor` and chart labels, call `useThemeColors()` inside the component. Static constants such as `colors.semantic.foreground` do not update when the theme changes. Include the palette in memo dependencies when deriving styles.

```tsx
import { View } from "react-native";
import { Info } from "lucide-react-native";
import { Text } from "@/components/ui/text";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from "@/i18n/use-app-translation";

export function OfflineNotice() {
  const palette = useThemeColors();
  const { t } = useAppTranslation();

  return (
    <View className="flex-row items-center gap-2 rounded-lg border border-info-border bg-info p-4">
      <Info size={18} color={palette.strong} />
      <Text className="flex-1 text-sm text-info-foreground">
        {t("common.youReNotConnected")}
      </Text>
    </View>
  );
}
```

Use `palette.icon` for navigation icons, `palette.muted` for supporting details and `palette.accent` for interactive icons. Preserve the existing sensor and safety meanings. Pair color with a label or icon. Prefer transparent artwork and inspect image edges on both surfaces. Reuse `FeedstockImage` for the catalog PNGs with cream backgrounds.

If a role is genuinely missing, define its default, light and dark values together in `global.css`. Add the corresponding native role to both palettes in `use-theme-colors.ts` when needed. Extend `tests/theme.test.js` to cover the new pairing and preserve existing light colors.

### Review checklist

- Switch from light to dark and back in Settings. Revisit the affected screen and confirm colors update without restarting, losing input or resetting navigation.
- Check applicable default, pressed, selected, focused, disabled, loading, empty, offline and error states. Open sheets, dialogs and pickers. Inspect icons, placeholders, images and chart labels in both themes.
- Check English and Tagalog at narrow widths. Target at least 4.5:1 contrast for normal text and 3:1 for large text and essential icons against their actual surfaces.
- Run `pnpm run typecheck` and `pnpm exec jest --runInBand tests/theme.test.js tests/theme-transition.test.js`. Run the relevant feature tests too. Record the platforms and states checked on-device and flag anything still unverified.

## Typography

Fonts load from `assets/fonts/` through `expo-font`. No Google-font package is needed.

| Utility | Local font |
| --- | --- |
| `font-sans`, `font-normal`, `font-regular` | SpotifyMix-Regular |
| `font-medium` | SpotifyMix-Medium |
| `font-semibold`, `font-bold` | SpotifyMix-Bold |
| `font-extrabold`, `font-black` | SpotifyMix-Extrabold, SpotifyMix-Black |
| `font-light`, `font-thin` | SpotifyMix-Light, SpotifyMix-Thin |

The root layout still registers `Montserrat-*` compatibility aliases, but they point to Spotify Mix files.

### Typography Scale & Line Heights

Always use semantic font tokens rather than arbitrary pixel classes (`text-[14px]` is forbidden). Tokens are configured in `global.css` with unitless line heights to prevent descender clipping on Spotify Mix:

| Token | Size | Line Height | Equivalent |
| --- | --- | --- | --- |
| `text-xs` | `0.75rem` (12px) | `1.35` | Helper text, metadata |
| `text-sm` | `0.875rem` (14px) | `1.4` | Standard UI body, form inputs |
| `text-base` | `1rem` (16px) | `1.45` | Primary body, button labels |
| `text-lg` | `1.125rem` (18px) | `1.4` | Card titles, subheadings |
| `text-xl` | `1.25rem` (20px) | `1.35` | Section headers |
| `text-2xl` | `1.5rem` (24px) | `1.25` | Screen titles, OTP digits |
| `text-3xl` | `2rem` (32px) | `1.2` | Hero metrics, screen hero headers |

### Text Scaling & Accessibility

Use `<Text>` from `@/components/ui/text` instead of raw React Native `<Text>`. It applies `maxFontSizeMultiplier = 1.15` by default to prevent large system accessibility font scales from overflowing cards, badges, and tab bars while keeping text accessible.

## Border Radii & Spacing

Always use existing tokens instead of arbitrary brackets (`rounded-[14px]` or `min-h-[99px]` are forbidden).

### Border Radii
| Token | Value | Common Usage |
| --- | --- | --- |
| `rounded-md` | `0.375rem` (6px) | Badges, small chips |
| `rounded-lg` | `0.5rem` (8px) | Inner card elements, small inputs |
| `rounded-xl` | `0.75rem` (12px) | Action sheets, standard inputs |
| `rounded-2xl` | `1rem` (16px) | Cards, dialog modals, primary surfaces |
| `rounded-3xl` | `1.5rem` (24px) | Large hero containers |
| `rounded-full` | `9999px` | Buttons, avatars, pill badges |

### Spacing Scale
- `--spacing` is set to `0.25rem` (4px).
- Use standard Tailwind utility steps (`p-4` = 16px, `gap-3` = 12px, `h-13` = 52px, `w-66` = 264px).
- Arbitrary dimension classes like `min-h-[99px]` must be mapped to the closest Tailwind spacing step (`min-h-25` = 100px).


## Components and feedback

1. Reuse `Button`, `Input`, and `Card` from `src/components/ui/`. `Button` uses `cva`, rounded-full styling, six variants, four sizes, and `loading`, `disabled` and opt-in `haptic` props. Not every component uses `cva` or `@rn-primitives`.
2. Use `ConfirmModal` for confirmation flows; `isDestructive` controls destructive presentation. Reuse the filter/date-range and birthday sheets for their existing flows.
3. The root mounts a custom Zustand-backed `Toast`; profile/settings use `useToast`. Some auth, batch and BLE paths still use `burnt`. Follow the component used in the flow you edit.
4. `BottomTabBar` uses native views and styles with active/inactive colors and haptics. The installed blur dependency does not mean the bar uses blur.

## Layout and form checks

Use `scrollPaddingBottom` and `floatingBottom` from `useDynamicLayout()` inside tabs; use `stackScrollPadding` outside tabs. These account for device insets and the tab bar.

For form changes, preserve keyboard avoidance, scrollable inputs, tap-to-dismiss behavior and visible submit buttons. Check loading, disabled, validation and dismissal states on a device.
