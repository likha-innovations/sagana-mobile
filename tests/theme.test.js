const fs = require("node:fs");
const path = require("node:path");
const { palette } = require("./theme-harness");

const css = fs.readFileSync(path.join(__dirname, "../global.css"), "utf8");
function tokens(theme) {
  const block = css.split("@variant " + theme + " {")[1].split("}")[0];
  return Object.fromEntries(
    [...block.matchAll(/--color-([\w-]+): (#[\da-f]{6});/gi)].map(
      ([, role, hex]) => [role, hex],
    ),
  );
}

function luminance(hex) {
  return hex.match(/\w\w/g).reduce((sum, channel, index) => {
    const c = parseInt(channel, 16) / 255;
    const linear = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    return sum + linear * [0.2126, 0.7152, 0.0722][index];
  }, 0);
}

test.each(["light", "dark"])("native colors match %s utilities", (theme) => {
  const t = tokens(theme);
  expect(palette(theme)).toMatchObject({
    icon: t.foreground,
    muted: t["muted-foreground"],
    canvas: t.background,
    info: t.info,
    warning: t["warning-surface"],
    accent: t["brand-accent"],
    action: t.primary,
    selection: t.selection,
    strong: t["brand-strong"],
    error: t["error-text"],
    border: t.border,
    hint: t.hint,
  });
});

test("light surfaces retain their original fills", () => {
  expect(tokens("light")).toMatchObject({
    metric: "#718619",
    info: "#F5F7E8",
    "info-border": "#CAD88C",
    "metric-value": "#F7F6F1",
    "metric-label": "#F7F6F1",
    selection: "#E5ECC4",
    "warning-surface": "#FEF2F2",
  });
});

test("dark-mode copy stays readable on its actual surface", () => {
  const t = tokens("dark");
  for (const [ink, surface] of [
    ["metric-value", "metric"],
    ["metric-label", "metric"],
    ["foreground", "info"],
    ["info-foreground", "info"],
    ["foreground", "selection"],
    ["brand-accent", "card"],
    ["brand-accent", "background"],
    ["warning-title", "warning-surface"],
    ["warning-copy", "warning-surface"],
    ["error-text", "warning-surface"],
    ["error-text", "card"],
    ["muted-foreground", "card"],
  ]) {
    const ratio = (luminance(t[ink]) + 0.05) / (luminance(t[surface]) + 0.05);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  }
});
