const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const { jest: jestMock, test, expect } = require("@jest/globals");

function load(file, dependencies) {
  const filename = path.join(__dirname, "..", file);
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
      require: (name) => dependencies[name] ?? require(name),
    },
    { filename },
  );
  return module.exports;
}

function nodes(node) {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap(nodes);
  return [node, ...nodes(node.props?.children)];
}

const machine = {
  id: "m1",
  name: "Sagana",
  status: "active",
  latestReadings: { temperature: 37 },
};
const icons = new Proxy({}, { get: (_, name) => String(name) });
const colors = {
  semantic: { foreground: "#414141", primaryForeground: "#fff" },
  brand: { 500: "#718619", 700: "#566811" },
  gray: { textIcon: "#888" },
  red: { 500: "red" },
  gradient: { statCard: { colors: ["green", "green"], start: {}, end: {} } },
  sensors: {
    temperature: "red",
    moisture: "blue",
    oxygen: "yellow",
    carbonDioxide: "green",
  },
};

function renderDetail(completed, activeBatch = null, offline = false) {
  const pushes = [];
  const query = {
    data: { ...machine, status: offline ? "offline" : machine.status },
    isPending: false,
    isError: false,
    refetch: jestMock.fn(),
  };
  const { default: Screen } = load("app/(app)/machines/[id].tsx", {
    react: {
      useCallback: (fn) => fn,
      useState: (value) => [value, jestMock.fn()],
    },
    "react-native": {
      View: "View",
      Text: "Text",
      ScrollView: "ScrollView",
      Pressable: "Pressable",
      Alert: {},
      useWindowDimensions: () => ({ width: 390, fontScale: 1 }),
    },
    "@/components/ui/text": { Text: "Text" },
    "react/jsx-runtime": require("react/jsx-runtime"),
    "expo-router": {
      useFocusEffect: () => {},
      useLocalSearchParams: () => ({ id: "m1" }),
      useRouter: () => ({
        push: (route) => pushes.push(route),
        back: jestMock.fn(),
      }),
    },
    "@/hooks/use-safe-router": {
      useSafeRouter: () => ({
        push: (route) => pushes.push(route),
        back: jestMock.fn(),
      }),
    },
    "lucide-react-native": icons,
    "expo-linear-gradient": { LinearGradient: "LinearGradient" },
    "@/hooks/use-machines": {
      useMachine: () => query,
      useMachineOverview: () => ({ ...query, data: null }),
    },
    "@/hooks/use-batches": {
      useActiveBatch: () => ({ ...query, data: activeBatch }),
      useCompletedBatches: () => completed,
      useFinishCompostBatch: () => ({}),
    },
    "@/hooks": {
      useDynamicLayout: () => ({
        headerPaddingTop: 48,
        scrollPaddingBottom: 80,
      }),
    },
    "@/constants": { colors },
    "@/lib/utils": { formatTimeAgo: () => "recently" },
    "@/lib/machine-overview": {
      getMachineState: () => ({ vacant: !activeBatch, disconnected: offline }),
    },
    "@/lib/logger": { createLogger: () => ({ screen: jestMock.fn() }) },
    "@/lib/dashboard": {
      getRecentCompletedBatches: (items) =>
        [...items].sort(
          (a, b) => Date.parse(b.completionDate) - Date.parse(a.completionDate),
        ),
    },
    "@/components/icons": { CompostIcon: "CompostIcon" },
    "@/components/history/feedstock-grid": { FeedstockGrid: "FeedstockGrid" },
    "@/components/history/history-state": { HistoryState: "HistoryState" },
    "@/components/dashboard": { QuickActionButton: "QuickActionButton" },
    "@/components/devices/sensor-stat-card": {
      SensorStatCard: "SensorStatCard",
    },
    "@/components/ui/skeleton": { Skeleton: "Skeleton" },
    "@/components/ui/empty-state": { EmptyState: "EmptyState" },
    "@/components/ui/confirm-modal": { ConfirmModal: "ConfirmModal" },
    "@/components/dashboard/completed-batch-card": {
      CompletedBatchCard: "CompletedBatchCard",
    },
  });
  return { tree: nodes(Screen()), pushes };
}

test("a vacant online machine shows EmptyState with enabled Start a new batch button and no completed batch card", () => {
  const result = renderDetail(
    { data: [], isPending: false, isError: false },
    null,
    false,
  );
  const emptyState = result.tree.find((node) => node.type === "EmptyState");
  expect(emptyState).toBeDefined();
  expect(emptyState.props.message).toBe("This machine is vacant.");
  expect(result.tree.some((node) => node.type === "CompletedBatchCard")).toBe(
    false,
  );
  expect(result.tree.some((node) => node.type === "SensorStatCard")).toBe(
    false,
  );

  const actionNodes = nodes(emptyState.props.action);
  const button = actionNodes.find((node) => node.type === "Pressable");
  expect(button.props.disabled).toBe(false);
  expect(
    actionNodes.some(
      (node) =>
        node.type === "Text" && node.props?.children === "Start a new batch",
    ),
  ).toBe(true);
  button.props.onPress();
  expect(result.pushes[0].pathname).toBe("/(app)/batch/new");
});

test("a vacant offline machine disables the Start a new batch button", () => {
  const disconnected = renderDetail(
    { data: undefined, isPending: true, isError: false },
    null,
    true,
  );
  const disconnectedEmptyState = disconnected.tree.find(
    (node) => node.type === "EmptyState",
  );
  const disabledButton = nodes(disconnectedEmptyState.props.action).find(
    (node) => node.type === "Pressable",
  );
  expect(disabledButton.props.disabled).toBe(true);
});

test("an active machine detail shows sensor readings and history navigation", () => {
  const { tree, pushes } = renderDetail(
    { data: [], isPending: false, isError: false },
    {
      id: "batch",
      machineId: "m1",
      status: "active",
      batchCode: "B1",
      startDate: "2026-01-01T00:00:00Z",
      totalWeight: 10,
      feedstocks: [],
    },
  );
  const cards = tree.filter((node) => node.type === "SensorStatCard");
  expect(cards).toHaveLength(4);
  expect(
    cards.find((card) => card.props.label === "Temperature").props.value,
  ).toBe("37°C");
  const historyLink = tree.find(
    (node) =>
      node.type === "Pressable" &&
      nodes(node).some((child) => child.props?.children === "View history"),
  );
  historyLink.props.onPress();
  expect(pushes[0].pathname).toBe("/(app)/machines/[id]/sensors-history");
});

test("an offline active machine keeps readings and automation cards without inventing their status", () => {
  const { tree } = renderDetail(
    { data: [], isPending: false, isError: false },
    {
      id: "batch",
      machineId: "m1",
      status: "active",
      batchCode: "B1",
      startDate: "2026-01-01T00:00:00Z",
      totalWeight: 10,
      feedstocks: [],
    },
    true,
  );
  expect(tree.filter((node) => node.type === "SensorStatCard")).toHaveLength(4);
  expect(tree.some((node) => node.props?.children === "Aeration")).toBe(true);
  expect(tree.some((node) => node.props?.children === "Sprinkler")).toBe(true);
  expect(
    tree.some(
      (node) => node.props?.children === "Automation status unavailable.",
    ),
  ).toBe(false);
  expect(
    tree.some(
      (node) => node.props?.children === "On" || node.props?.children === "Off",
    ),
  ).toBe(false);
});

function loadMachineCard(dimensions, language = "en") {
  const { MachineCard } = load("src/components/devices/machine-card.tsx", {
    "@/i18n/use-app-translation": {
      useAppTranslation: () =>
        require("./i18n-harness").useAppTranslation(language),
    },
    "react-native": {
      View: "View",
      Text: "Text",
      Pressable: "Pressable",
      useWindowDimensions: () => dimensions,
    },
    "@/components/ui/text": { Text: "Text" },
    "react/jsx-runtime": require("react/jsx-runtime"),
    "lucide-react-native": icons,
    "@/components/icons": { CompostIcon: "CompostIcon" },
    "@/constants": { colors },
    "@/lib/machine-overview": {
      getMachineState: (m, batch) => ({
        vacant: !batch,
        disconnected: m.status === "offline",
      }),
    },
    "@/lib/utils": { formatTimeAgo: () => "2m ago" },
    "@/hooks/use-press-guard": { usePressGuard: () => (fn) => fn },
  });

  return MachineCard;
}

test.each(["en", "tl"])(
  "sensor rows adapt without changing readings or sending commands (%s)",
  (language) => {
    const dimensions = {};
    const Card = loadMachineCard(dimensions, language);
    const onPress = jestMock.fn();
    for (const width of [320, 360, 390, 412, 430]) {
      for (const fontScale of [1, 1.5]) {
        Object.assign(dimensions, { width, fontScale });
        const tree = nodes(
          Card({ machine, activeBatch: { compostingPhases: [] }, onPress }),
        );
        const tiles = tree.filter(
          (n) => n.props?.style?.flexBasis !== undefined,
        );
        expect(tiles).toHaveLength(4);
        const stacked = language === "tl" || width === 320 || fontScale > 1.2;
        for (const tile of tiles) {
          expect(tile.props.style.flexBasis).toBe(stacked ? "47%" : 0);
        }
        expect(tree.some((n) => n.props?.children === "37°C")).toBe(true);
        const moisture = tree.find(
          (n) =>
            n.props?.children ===
            (language === "tl" ? "Halumigmig" : "Moisture"),
        );
        expect(moisture).toBeDefined();
        expect(moisture.props.numberOfLines).toBeUndefined();
      }
    }
    expect(onPress).not.toHaveBeenCalled();
  },
);

test("machine cards match all 4 Figma states (online/offline x active/vacant)", () => {
  const MachineCard = loadMachineCard({ width: 390, fontScale: 1 });
  // 1. Online + Vacant: "--" sensors, "Vacant", no offline warning
  const onlineVacant = nodes(
    MachineCard({ machine, activeBatch: null, onPress: jestMock.fn() }),
  );
  expect(onlineVacant.some((n) => n.props?.children === "37°C")).toBe(false);
  expect(onlineVacant.some((n) => n.props?.children === "Vacant")).toBe(true);
  expect(
    onlineVacant.some(
      (n) => n.props?.children === "Offline, readings may be outdated!",
    ),
  ).toBe(false);

  // 2. Online + Active: sensor readings + "Composting" fallback for empty phase
  const onlineActive = nodes(
    MachineCard({
      machine,
      activeBatch: { compostingPhases: [{ status: "active", phaseName: "" }] },
      onPress: jestMock.fn(),
    }),
  );
  expect(onlineActive.some((n) => n.props?.children === "37°C")).toBe(true);
  expect(onlineActive.some((n) => n.props?.children === "Composting")).toBe(
    true,
  );
  expect(
    onlineActive.some(
      (n) => n.props?.children === "Offline, readings may be outdated!",
    ),
  ).toBe(false);

  // 3. Offline + Active: readings + offline warning + opacity-60
  const offlineActive = nodes(
    MachineCard({
      machine: { ...machine, status: "offline" },
      activeBatch: {
        compostingPhases: [{ status: "active", phaseName: "Thermophilic" }],
      },
      onPress: jestMock.fn(),
    }),
  );
  expect(offlineActive.some((n) => n.props?.children === "37°C")).toBe(true);
  expect(
    offlineActive.some(
      (n) => n.props?.children === "Offline, readings may be outdated!",
    ),
  ).toBe(true);
  expect(
    offlineActive.filter((n) =>
      String(n.props?.className ?? "").includes("opacity-60"),
    ).length,
  ).toBeGreaterThanOrEqual(2);

  // 4. Offline + Vacant: "--" sensors, "Vacant", NO offline warning, opacity-60
  const offlineVacant = nodes(
    MachineCard({
      machine: { ...machine, status: "offline" },
      activeBatch: null,
      onPress: jestMock.fn(),
    }),
  );
  expect(offlineVacant.some((n) => n.props?.children === "37°C")).toBe(false);
  expect(offlineVacant.some((n) => n.props?.children === "Vacant")).toBe(true);
  expect(
    offlineVacant.some(
      (n) => n.props?.children === "Offline, readings may be outdated!",
    ),
  ).toBe(false);
  expect(
    offlineVacant.filter((n) =>
      String(n.props?.className ?? "").includes("opacity-60"),
    ).length,
  ).toBeGreaterThanOrEqual(2);
});

test("data errors show a retry action and disable it while retrying", () => {
  const { HistoryState } = load("src/components/history/history-state.tsx", {
    "react-native": { View: "View", Text: "Text", Pressable: "Pressable" },
    "@/components/ui/text": { Text: "Text" },
    "react/jsx-runtime": require("react/jsx-runtime"),
    "lucide-react-native": icons,
    "@/constants": { colors },
  });
  const retry = jestMock.fn();
  const tree = nodes(
    HistoryState({ message: "Could not load machines.", onRetry: retry }),
  );
  const button = tree.find((node) => node.type === "Pressable");
  expect(button.props.disabled).toBe(false);
  button.props.onPress();
  expect(retry).toHaveBeenCalled();
  const retrying = nodes(
    HistoryState({
      message: "Could not load machines.",
      onRetry: retry,
      retrying: true,
    }),
  );
  expect(
    retrying.find((node) => node.type === "Pressable").props.disabled,
  ).toBe(true);
  expect(retrying.some((node) => node.props?.children === "Retrying…")).toBe(
    true,
  );
});
