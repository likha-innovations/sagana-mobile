const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const { jest: mock, test, expect } = require("@jest/globals");

function render(step, weights, options = {}) {
  const mutateAsync = mock.fn().mockResolvedValue({});
  const refetchBatches = mock.fn();
  const setWeights = mock.fn();
  const setters = [mock.fn(), mock.fn(), mock.fn(), setWeights];
  const values = [step, "machine-1", null, weights];
  let stateIndex = 0;
  const dependencies = {
    react: {
      useState: () => {
        const index = stateIndex++;
        return [values[index], setters[index]];
      },
      useEffect: () => {},
      useMemo: (fn) => fn(),
      useRef: () => ({ current: null }),
      useCallback: (fn) => fn,
    },
    "react-native": new Proxy(
      {
        Platform: { OS: "android" },
        useWindowDimensions: () => ({ width: 390, fontScale: 1 }),
      },
      { get: (target, key) => target[key] ?? key },
    ),
    "@gorhom/bottom-sheet": new Proxy({}, { get: (_, key) => key }),
    "expo-router": {
      useRouter: () => ({}),
      useLocalSearchParams: () => ({}),
      useFocusEffect: () => {},
    },
    "@/hooks/use-safe-router": {
      useSafeRouter: () => ({}),
    },
    "lucide-react-native": new Proxy({}, { get: (_, key) => key }),
    "@/components/ui/feedstock-image": { FeedstockImage: "FeedstockImage" },
    "lottie-react-native": new Proxy({}, { get: () => "LottieView" }),
    "@/components/ui/success-screen": { SuccessScreen: "SuccessScreen" },
    "@/components/ui/progress-bar": { ProgressBar: "ProgressBar" },
    "@/components/ui/step-transition": {
      StepTransition: ({ children }) => children,
    },
    "@/components/ui/text": { Text: "Text" },
    "@/components/ui": {
      SuccessScreen: "SuccessScreen",
      ProgressBar: "ProgressBar",
      StepTransition: ({ children }) => children,
    },
    "expo-haptics": {
      impactAsync: mock.fn(),
      notificationAsync: mock.fn(),
      ImpactFeedbackStyle: {},
      NotificationFeedbackType: {},
    },
    burnt: { toast: mock.fn() },
    "@/hooks/use-layout": {
      useDynamicLayout: () => ({
        insets: { bottom: 0 },
        headerPaddingTop: 16,
        stackScrollPadding: 40,
      }),
    },
    "@/hooks/use-machines": {
      useMachines: () => ({ data: options.machines ?? [] }),
    },
    "@/hooks/use-batches": {
      useFeedstocks: () => ({
        data: [
          { id: "coffee", name: "Coffee Grounds" },
          { id: "leaves", name: "Dry Leaves" },
        ],
      }),
      useCreateCompostBatch: () => ({ mutateAsync }),
      useCompostBatches: () => ({
        data: options.batches,
        isPending: false,
        isError: false,
        refetch: refetchBatches,
      }),
    },
    "@/types/batch": { MIN_BATCH_WEIGHT_KG: 40, MAX_BATCH_WEIGHT_KG: 70 },
    "@/constants/feedstocks": { getFeedstockImage: () => 1 },
  };
  const filename = path.join(__dirname, "..", "app/(app)/batch/new.tsx");
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(
    code,
    {
      module,
      exports: module.exports,
      require: (name) => {
        if (name.startsWith("@/assets/")) return 1;
        return dependencies[name] ?? require(name);
      },
    },
    { filename },
  );
  function nodes(node) {
    if (!node || typeof node !== "object") return [];
    if (Array.isArray(node)) return node.flatMap(nodes);
    return [node, ...nodes(node.props?.children)];
  }
  return { tree: nodes(module.exports.default()), setWeights, mutateAsync };
}

test("feedstock grid enforces 40-70kg total weight bounds and shows capacity errors", () => {
  const empty = render(3, {});
  const inputs = empty.tree.filter((node) => node.type === "TextInput");
  expect(inputs.map((node) => node.props.accessibilityLabel)).toEqual([
    "Coffee Grounds weight in kilograms",
    "Dry Leaves weight in kilograms",
  ]);
  const next = empty.tree.find(
    (node) =>
      node.type === "TouchableOpacity" &&
      node.props.children?.props?.children === "Next",
  );
  expect(next.props.disabled).toBe(true);
  inputs[0].props.onChangeText("1.5");
  expect(empty.setWeights.mock.calls[0][0]({})).toEqual({ coffee: "1.5" });
  inputs[0].props.onChangeText("1.5.2");
  expect(empty.setWeights).toHaveBeenCalledTimes(1);

  const belowMin = render(3, { coffee: "39.9", leaves: "0" });
  expect(
    belowMin.tree.find(
      (node) =>
        node.type === "TouchableOpacity" &&
        node.props.children?.props?.children === "Next",
    ).props.disabled,
  ).toBe(true);
  expect(
    belowMin.tree.some(
      (node) =>
        node.type === "Text" &&
        String(node.props.children).includes(
          "Minimum total feedstock weight is 40 kg",
        ),
    ),
  ).toBe(true);

  const valid = render(3, { coffee: "40", leaves: "30" });
  expect(
    valid.tree.find(
      (node) =>
        node.type === "TouchableOpacity" &&
        node.props.children?.props?.children === "Next",
    ).props.disabled,
  ).toBe(false);

  const overMax = render(3, { coffee: "40.5", leaves: "30" });
  expect(
    overMax.tree.find(
      (node) =>
        node.type === "TouchableOpacity" &&
        node.props.children?.props?.children === "Next",
    ).props.disabled,
  ).toBe(true);
  expect(
    overMax.tree.some(
      (node) =>
        node.type === "Text" &&
        String(node.props.children).includes(
          "Maximum capacity reached (70 kg max",
        ),
    ),
  ).toBe(true);

  const incomplete = render(3, { coffee: "45", leaves: "." });
  expect(
    incomplete.tree.find(
      (node) =>
        node.type === "TouchableOpacity" &&
        node.props.children?.props?.children === "Next",
    ).props.disabled,
  ).toBe(true);
});

test("machine selector puts online available machines first and hides removed machines", () => {
  const screen = render(
    1,
    {},
    {
      machines: [
        {
          id: "m-off",
          name: "Offline Unit",
          status: "offline",
          createdAt: "2026-12-01T00:00:00Z",
        },
        {
          id: "m-busy",
          name: "Busy Unit",
          status: "online",
          createdAt: "2026-12-01T01:00:00Z",
        },
        {
          id: "m-rem",
          name: "Removed Unit",
          status: "online",
          createdAt: "2026-12-01T02:00:00Z",
          removedAt: "2026-12-01T03:00:00Z",
        },
        {
          id: "m-avail",
          name: "Available Unit",
          status: "online",
          createdAt: "2026-11-30T00:00:00Z",
        },
      ],
      batches: [{ id: "b-1", machineId: "m-busy", status: "active" }],
    },
  );
  const modalNames = screen.tree
    .filter(
      (node) => node.type === "Text" && typeof node.props.children === "string",
    )
    .map((node) => node.props.children)
    .filter((text) => text.endsWith(" Unit"));
  expect(modalNames).toEqual(["Available Unit", "Busy Unit", "Offline Unit"]);
});

test("batch creation submits only feedstocks with positive weights", async () => {
  const screen = render(4, { coffee: "45", leaves: "0" });
  const submit = screen.tree.find(
    (node) =>
      node.type === "TouchableOpacity" &&
      node.props.children?.props?.children ===
        "I have transferred the feedstocks",
  );
  await submit.props.onPress();
  expect(
    JSON.parse(JSON.stringify(screen.mutateAsync.mock.calls[0][0])),
  ).toEqual({
    machineId: "machine-1",
    feedstocks: [{ id: "coffee", weight: 45 }],
  });
});
