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

describe("password emoji validation (#130)", () => {
  const { hasEmoji, stripEmojis } = loadUtils();

  test("allows standard ASCII letters, numbers, and password symbols", () => {
    const valid = 'StrongPass123!@#$%^&*(),.?":{}|<>';
    expect(hasEmoji(valid)).toBe(false);
    expect(stripEmojis(valid)).toBe(valid);
  });

  test("detects and strips standard emojis", () => {
    expect(hasEmoji("Pass🔑123!🔥")).toBe(true);
    expect(stripEmojis("Pass🔑123!🔥")).toBe("Pass123!");
  });

  test("strips ZWJ family sequences and variation selectors cleanly", () => {
    const withZwj = "Abc👨‍👩‍👧‍👦❤️123!";
    expect(hasEmoji(withZwj)).toBe(true);
    expect(stripEmojis(withZwj)).toBe("Abc123!");
  });
});
