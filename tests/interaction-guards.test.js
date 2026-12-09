const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const { jest: mock, describe, test, expect } = require("@jest/globals");

function loadSource(file, dependencies = {}) {
  const filename = path.join(__dirname, "..", file);
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(
    code,
    {
      module,
      exports: module.exports,
      require: (name) => dependencies[name] ?? require(name),
      Date,
    },
    { filename },
  );
  return module.exports;
}

describe("createPressGuard", () => {
  const { createPressGuard } = loadSource("src/lib/press-guard.ts");

  test("allows first press, drops rapid presses within cooldown, and allows after cooldown", () => {
    let clock = 0;
    const guard = createPressGuard({ cooldownMs: 450, now: () => clock });
    const handler = mock.fn();

    expect(guard.run(handler)).toBe(true);
    expect(handler).toHaveBeenCalledTimes(1);

    clock = 200;
    expect(guard.run(handler)).toBe(false);
    expect(handler).toHaveBeenCalledTimes(1);

    clock = 449;
    expect(guard.run(handler)).toBe(false);
    expect(handler).toHaveBeenCalledTimes(1);

    clock = 450;
    expect(guard.run(handler)).toBe(true);
    expect(handler).toHaveBeenCalledTimes(2);
  });

  test("blocks re-entrant presses while async handler is pending even after cooldown, and unlocks on resolve", async () => {
    let clock = 0;
    const guard = createPressGuard({ cooldownMs: 450, now: () => clock });
    let resolvePromise;
    const asyncHandler = mock.fn(
      () =>
        new Promise((resolve) => {
          resolvePromise = resolve;
        }),
    );

    expect(guard.run(asyncHandler)).toBe(true);
    expect(guard.isBusy()).toBe(true);

    clock = 1000;
    expect(guard.run(asyncHandler)).toBe(false);
    expect(asyncHandler).toHaveBeenCalledTimes(1);

    resolvePromise("done");
    await Promise.resolve();
    await Promise.resolve();

    expect(guard.isBusy()).toBe(false);
    expect(guard.run(asyncHandler)).toBe(true);
    expect(asyncHandler).toHaveBeenCalledTimes(2);
  });

  test("unlocks on async rejection without causing unhandled rejection", async () => {
    let clock = 0;
    const guard = createPressGuard({ cooldownMs: 450, now: () => clock });
    let rejectPromise;
    const failingHandler = mock.fn(
      () =>
        new Promise((_, reject) => {
          rejectPromise = reject;
        }),
    );

    expect(guard.run(failingHandler)).toBe(true);
    expect(guard.isBusy()).toBe(true);

    rejectPromise(new Error("boom"));
    await Promise.resolve();
    await Promise.resolve();

    expect(guard.isBusy()).toBe(false);
    clock = 500;
    expect(guard.run(mock.fn())).toBe(true);
  });

  test("cooldownMs: 0 disables time cooldown while still preventing async re-entrancy", async () => {
    let clock = 100;
    const guard = createPressGuard({ cooldownMs: 0, now: () => clock });
    const syncHandler = mock.fn();

    expect(guard.run(syncHandler)).toBe(true);
    expect(guard.run(syncHandler)).toBe(true);
    expect(syncHandler).toHaveBeenCalledTimes(2);

    let resolvePromise;
    const asyncHandler = mock.fn(
      () =>
        new Promise((resolve) => {
          resolvePromise = resolve;
        }),
    );

    expect(guard.run(asyncHandler)).toBe(true);
    expect(guard.run(asyncHandler)).toBe(false);
    expect(asyncHandler).toHaveBeenCalledTimes(1);

    resolvePromise();
    await Promise.resolve();
    await Promise.resolve();

    expect(guard.run(asyncHandler)).toBe(true);
    expect(asyncHandler).toHaveBeenCalledTimes(2);
  });
});

describe("createNavigationGuard and guardRouter", () => {
  const {
    createNavigationGuard,
    guardRouter,
    DEFAULT_NAVIGATION_COOLDOWN_MS,
    resolveHrefKey,
  } = loadSource("src/lib/navigation-guard.ts");

  test("defaults navigation cooldown to 800ms", () => {
    expect(DEFAULT_NAVIGATION_COOLDOWN_MS).toBe(800);
  });

  test("blocks rapid duplicate push and cross-route push within 500ms, allows after 500ms", () => {
    let clock = 0;
    const guard = createNavigationGuard(500, () => clock);
    const rawRouter = {
      push: mock.fn(),
      navigate: mock.fn(),
      back: mock.fn(),
      replace: mock.fn(),
      dismiss: mock.fn(),
      canGoBack: () => true,
    };
    const router = guardRouter(rawRouter, guard);

    router.push("/(app)/batch/new");
    clock = 150;
    router.push("/(app)/batch/new");
    clock = 300;
    router.push("/(app)/machine-registration/new");

    expect(rawRouter.push).toHaveBeenCalledTimes(1);
    expect(rawRouter.push).toHaveBeenCalledWith("/(app)/batch/new");

    clock = 500;
    router.push("/(app)/machine-registration/new");
    expect(rawRouter.push).toHaveBeenCalledTimes(2);
    expect(rawRouter.push).toHaveBeenLastCalledWith(
      "/(app)/machine-registration/new",
    );
  });

  test("blocks rapid duplicate back calls within 500ms", () => {
    let clock = 0;
    const guard = createNavigationGuard(500, () => clock);
    const rawRouter = {
      push: mock.fn(),
      back: mock.fn(),
    };
    const router = guardRouter(rawRouter, guard);

    router.back();
    clock = 250;
    router.back();
    expect(rawRouter.back).toHaveBeenCalledTimes(1);

    clock = 500;
    router.back();
    expect(rawRouter.back).toHaveBeenCalledTimes(2);
  });

  test("replace always executes immediately even while locked and stamps the lock", () => {
    let clock = 0;
    const guard = createNavigationGuard(500, () => clock);
    const rawRouter = {
      push: mock.fn(),
      back: mock.fn(),
      replace: mock.fn(),
    };
    const router = guardRouter(rawRouter, guard);

    router.push("/(app)/machines/1");
    clock = 100;
    router.replace("/(auth)/sign-in");
    expect(rawRouter.replace).toHaveBeenCalledTimes(1);
    expect(rawRouter.replace).toHaveBeenCalledWith("/(auth)/sign-in");

    clock = 400;
    router.push("/(app)/batch/new");
    expect(rawRouter.push).toHaveBeenCalledTimes(1);

    clock = 600;
    router.push("/(app)/batch/new");
    expect(rawRouter.push).toHaveBeenCalledTimes(2);
  });

  test("dedupes push to active href while allowing distinct dynamic params", () => {
    let clock = 0;
    let currentHref = "/(app)/machines/1";
    const guard = createNavigationGuard(800, () => clock);
    const rawRouter = {
      push: mock.fn(),
      back: mock.fn(),
    };
    const router = guardRouter(rawRouter, guard, 800, () => currentHref);

    // Same route as current screen is ignored even after cooldown
    router.push({ pathname: "/(app)/machines/[id]", params: { id: "1" } });
    clock = 2000;
    router.push("/(app)/machines/1");
    expect(rawRouter.push).toHaveBeenCalledTimes(0);

    // Different dynamic param is allowed
    router.push({ pathname: "/(app)/machines/[id]", params: { id: "2" } });
    expect(rawRouter.push).toHaveBeenCalledTimes(1);
    expect(
      resolveHrefKey({ pathname: "/(app)/machines/[id]", params: { id: "2" } }),
    ).toBe("/(app)/machines/2");
  });
});
