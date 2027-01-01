import { useUniwind } from "uniwind";
import { colors } from "@/constants/colors";

// Native color props (SVG, calendars and sheets) cannot consume utility classes.
const light = {
  scheme: "light" as const,
  switchOff: colors.neutral[300],
  icon: colors.semantic.foreground,
  muted: colors.gray.textIcon,
  subtle: colors.neutral[300],
  hint: "#96958F",
  placeholder: "#898981",
  close: "#262626",
  accent: colors.brand[500],
  strong: colors.brand[700],
  action: colors.brand[500],
  selection: colors.brand[100],
  canvas: colors.semantic.background,
  sheet: "#FAF9EE",
  sheetSelection: "#EAE8DD",
  handle: colors.gray.progress,
  border: colors.gray.border,
  error: colors.red[500],
  warning: colors.red[50],
  info: colors.brand[50],
  sensor: colors.purple[50],
  neutral: colors.neutral[100],
  gradient: colors.gradient.statCard.colors,
  actionGradient: colors.gradient.actionButton.colors,
};

const dark = {
  scheme: "dark" as const,
  switchOff: colors.neutral[500],
  icon: colors.neutral[50],
  muted: colors.neutral[200],
  subtle: colors.neutral[200],
  hint: colors.neutral[200],
  placeholder: colors.neutral[200],
  close: colors.neutral[50],
  accent: colors.brand[300],
  strong: colors.brand[200],
  action: colors.brand[700],
  selection: colors.brand[900],
  canvas: colors.neutral[900],
  sheet: colors.neutral[700],
  sheetSelection: colors.neutral[500],
  handle: colors.neutral[300],
  border: colors.neutral[500],
  error: "#FF9393",
  warning: "#392323",
  info: "#252B20",
  sensor: "#382843",
  neutral: colors.neutral[500],
  gradient: ["#45552A", "#28351E"] as const,
  actionGradient: ["#45552A", "#28351E"] as const,
} satisfies Record<keyof typeof light, string | readonly [string, string]>;

export function useThemeColors() {
  return useUniwind().theme === "dark" ? dark : light;
}
