# Writing localized UI

Every new or edited piece of app-owned UI text must ship in English and Tagalog in the same change. This includes button titles, headers, placeholders, validation messages, dialogs, toasts, empty and loading states, notification templates, screen-reader labels and hints.

## Add a message

1. Look for a key with the same meaning in `src/i18n/en`. Reuse it when the context matches. Otherwise add a descriptive camelCase key to the feature file and its counterpart in `src/i18n/tl`. Use conversational Tagalog with familiar technical terms. Register both modules in `src/i18n/resources.ts` if you introduce a new group.
2. Translate the full sentence. Use identical named parameters in both languages so translators can move words naturally. For counts use i18next's `count` and the appropriate plural forms. See `common.duration` for an example.
3. Call `useAppTranslation()` in the component. Translate when rendering so a language change updates the screen without resetting the form. Include the translator in dependencies when memoizing translated output.

For example, the existing `batches.weightInKilograms` key uses these two values.

| File | Message |
| --- | --- |
| `en/batches.ts` | `{{feedstock}} weight in kilograms` |
| `tl/batches.ts` | `Timbang ng {{feedstock}} sa kilo` |

```tsx
import { useAppTranslation } from "@/i18n/use-app-translation";

const { t, label } = useAppTranslation();
const weightLabel = t("batches.weightInKilograms", {
  feedstock: label(feedstock.name),
});
```

Pass `weightLabel` to the input's `accessibilityLabel`. Use `feedstock.name` for image lookup and `feedstock.id` for form state and submission.

## Keep display text separate from logic

- Use typed `t()` keys for new copy. Reserve `label()` for known existing English labels such as catalog entries and filters. Avoid inline language checks and hardcoded English fallbacks.
- Store stable values for routes, filters, enums, API payloads, validation codes, telemetry and device commands. Translate their presentation only. Keep user input, names, Wi-Fi identifiers, quantities, units and precision intact.
- Translate known server events only when all required data is available. Preserve the original text for unknown events. Follow the [coverage notes](./ui-status.md#language-coverage) for pending legal and safety review.
- Let translated text wrap. Use flexible heights and stack controls on narrow screens. Avoid truncating actions and warnings.

## Before submitting

- Run `pnpm run typecheck` and `pnpm exec jest --runInBand tests/localization.test.js`. These checks catch invalid typed keys, missing dictionary entries and mismatched parameters. They cannot detect every hardcoded string.
- Review the diff for literal UI text, including accessibility props. Test the affected flow in both languages and both themes at 320dp and a standard width with enlarged system text. Check for clipping, missing labels and raw keys.
- Switch languages with a draft open and verify the values, selected options and submitted payload stay the same. Record any native checks you could not run.
