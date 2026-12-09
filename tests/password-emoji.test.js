const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const { describe, test, expect } = require("@jest/globals");

function loadUtils() {
  const filename = path.join(__dirname, "..", "src/lib/utils.ts");
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const module = { exports: {} };
  const deps = {
    clsx: { clsx: (...args) => args.join(" ") },
    "tailwind-merge": { twMerge: (s) => s },
  };
  vm.runInNewContext(
    code,
    {
      module,
      exports: module.exports,
      require: (name) => deps[name] ?? require(name),
      Date,
    },
    { filename },
  );
  return module.exports;
}

describe("input emoji validation (#130)", () => {
  const { hasEmoji, stripEmojis } = loadUtils();

  test("removes stripEmojis so emojis are rejected rather than stripped", () => {
    expect(stripEmojis).toBeUndefined();
  });

  test("allows standard ASCII letters, numbers, symbols, and Filipino accented names", () => {
    expect(hasEmoji('StrongPass123!@#$%^&*(),.?":{}|<>')).toBe(false);
    expect(hasEmoji("Niño Peña")).toBe(false);
  });

  test("detects standard emojis, ZWJ sequences, flags, keycaps, and skin tone modifiers", () => {
    expect(hasEmoji("Pass🔑123!🔥")).toBe(true);
    expect(hasEmoji("Abc👨‍👩‍👧‍👦❤️123!")).toBe(true);
    expect(hasEmoji("PH🇵🇭")).toBe(true);
    expect(hasEmoji("1️⃣")).toBe(true);
    expect(hasEmoji("🏻")).toBe(true);
  });

  test("shared input components reject emojis across all fields without stripping", () => {
    const inputFiles = [
      "src/components/auth/floating-input.tsx",
      "src/components/ui/floating-input.tsx",
      "src/components/ui/input.tsx",
    ];
    for (const relPath of inputFiles) {
      const source = fs.readFileSync(
        path.join(__dirname, "..", relPath),
        "utf8",
      );
      expect(source).not.toContain("stripEmojis");
      expect(source).toContain("if (hasEmoji(text)) return;");
    }
  });
});
