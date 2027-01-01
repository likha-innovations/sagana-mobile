const { load, palette } = require("./theme-harness");

test.each(["dark", "light"])(
  "covers the old palette before applying %s",
  (target) => {
    const timers = [];
    const effects = [];
    const { ThemeTransition } = load("components/ui/theme-transition.tsx", {
      react: { useEffect: (fn) => effects.push(fn) },
      "react/jsx-runtime": require("react/jsx-runtime"),
      "react-native": { StyleSheet: { create: (styles) => styles } },
      "lucide-react-native": { Moon: "Moon", Sun: "Sun" },
      "@/constants": load("constants/colors.ts"),
      "react-native-worklets": { scheduleOnRN: (fn, ...args) => fn(...args) },
      "react-native-reanimated": {
        default: { View: "View" },
        useSharedValue: (value) => ({ value }),
        useAnimatedStyle: (fn) => fn(),
        Easing: { out: (fn) => fn },
        withTiming: (value, options, done) => {
          if (done) timers.push({ value, done });
          return value;
        },
      },
    });
    const onCovered = jest.fn();
    const onFinish = jest.fn();
    const render = (applied) =>
      ThemeTransition({ target, applied, onCovered, onFinish });
    const screen = render(false);
    expect(screen.props.style).toContainEqual({
      backgroundColor: palette(target).canvas,
    });
    expect(screen.props.children.props.children.type).toBe(
      target === "dark" ? "Moon" : "Sun",
    );
    effects.forEach((fn) => fn());
    expect(onCovered).not.toHaveBeenCalled();
    expect(timers).toHaveLength(1);
    expect(timers[0].value).toBe(1);
    timers[0].done(true);
    expect(onCovered).toHaveBeenCalledWith(target);
    expect(onFinish).not.toHaveBeenCalled();
    render(true);
    // Only the effect depending on the applied palette runs again.
    effects.at(-1)();
    expect(timers[1].value).toBe(0);
    timers[1].done(true);
    expect(onFinish).toHaveBeenCalledTimes(1);
  },
);
