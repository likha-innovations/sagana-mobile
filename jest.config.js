module.exports = {
  testEnvironment: "node",
  transform: {},
  moduleNameMapper: {
    "^@/i18n/use-app-translation$": "<rootDir>/tests/i18n-harness.js",
  },
  testMatch: ["<rootDir>/tests/**/*.test.js"],
};
