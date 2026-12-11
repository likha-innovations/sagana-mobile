export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "type-enum": [
      2,
      "always",
      [
        "feat",
        "fix",
        "docs",
        "refactor",
        "perf",
        "test",
        "chore",
        "ci",
        "build",
        "style",
        "revert",
      ],
    ],
    "header-max-length": [2, "always", 72],
  },
};
