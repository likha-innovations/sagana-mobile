const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const vm = require("node:vm");

function load(name) {
  const file = path.resolve(__dirname, "../src/i18n", name + ".ts");
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const exports = {};
  vm.runInNewContext(
    code,
    {
      exports,
      require: (id) => (id.startsWith(".") ? load(id) : require(id)),
    },
    { filename: file },
  );
  return exports;
}

const { i18n, resolveLanguage, displayValue } = load("index");

function useAppTranslation(language = "en") {
  const t = i18n.getFixedT(language);
  return { language, t, label: (value) => displayValue(value, t, language) };
}

module.exports = {
  i18n,
  resolveLanguage,
  displayValue,
  useAppTranslation,
  load,
};
