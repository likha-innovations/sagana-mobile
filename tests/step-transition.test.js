const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const { jest: mock, test, expect } = require("@jest/globals");

function renderStepTransition(
  stepKey,
  direction,
  { firstRender = false, reducedMotion = false } = {},
) {
  const translateWrites = [];
  let tx = 0;
  const translateX = {
    get value() {
      return tx;
    },
    set value(v) {
      tx = v;
      translateWrites.push(v);
    },
  };
  const opacity = { value: 1 };
  const withTiming = mock.fn((toValue) => toValue);
  let sharedIndex = 0;
  const sharedValues = [translateX, opacity];
  const isFirstRef = { current: firstRender };

  const deps = {
    react: {
      useRef: () => isFirstRef,
      useEffect: (fn) => fn(),
    },
    "react/jsx-runtime": {
      jsx: (type, props) => ({ type, props }),
      jsxs: (type, props) => ({ type, props }),
    },
    "react-native-reanimated": {
      __esModule: true,
      default: { View: "AnimatedView" },
      Easing: { out: () => "easeOut", cubic: "cubic" },
      useReducedMotion: () => reducedMotion,
      useSharedValue: () => sharedValues[sharedIndex++],
      useAnimatedStyle: (fn) => fn(),
      withTiming,
    },
  };

  const filename = path.join(
    __dirname,
    "../src/components/ui/step-transition.tsx",
  );
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const mod = { exports: {} };
  vm.runInNewContext(
    code,
    {
      module: mod,
      exports: mod.exports,
      require: (name) => deps[name] ?? require(name),
    },
    { filename },
  );

  const element = mod.exports.StepTransition({
    stepKey,
    direction,
    children: "child",
  });
  return { element, withTiming, translateWrites };
}

test("StepTransition slides from right on forward and from left on back", () => {
  const initial = renderStepTransition(1, "forward", { firstRender: true });
  expect(initial.withTiming).not.toHaveBeenCalled();

  const forward = renderStepTransition(2, "forward", { firstRender: false });
  expect(forward.translateWrites).toEqual([32, 0]);
  expect(forward.withTiming).toHaveBeenCalledWith(
    0,
    expect.objectContaining({ duration: 220 }),
  );
  expect(forward.element.props.style).toEqual({
    transform: [{ translateX: 0 }],
    opacity: 1,
  });

  const back = renderStepTransition(1, "back", { firstRender: false });
  expect(back.translateWrites).toEqual([-32, 0]);
  expect(back.withTiming).toHaveBeenCalledWith(
    0,
    expect.objectContaining({ duration: 220 }),
  );

  const reduced = renderStepTransition(2, "forward", {
    firstRender: false,
    reducedMotion: true,
  });
  expect(reduced.translateWrites).toEqual([0]);
  expect(reduced.withTiming).not.toHaveBeenCalled();
});
