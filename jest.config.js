module.exports = {
  testEnvironment: "node",
  transform: {},
  moduleNameMapper: {
    "^@/hooks/use-theme-colors$": "<rootDir>/tests/theme-harness.js",
    "^@/i18n/alerts$": "<rootDir>/tests/alerts-harness.js",
    "^@/i18n/use-app-translation$": "<rootDir>/tests/i18n-harness.js",
  },
  testMatch: ["<rootDir>/tests/**/*.test.js"],
};
