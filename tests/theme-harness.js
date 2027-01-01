const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const vm = require("node:vm");

function load(file, dependencies = {}) {
  const filename = path.resolve(__dirname, "../src", file);
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const exports = {};
  vm.runInNewContext(
    code,
    {
      exports,
      require: (id) => dependencies[id],
    },
    { filename },
  );
  return exports;
}

const constants = load("constants/colors.ts");
function palette(theme) {
  return load("hooks/use-theme-colors.ts", {
    "@/constants/colors": constants,
    uniwind: { useUniwind: () => ({ theme }) },
  }).useThemeColors();
}

const light = palette("light");
module.exports = { load, palette, useThemeColors: () => light };
