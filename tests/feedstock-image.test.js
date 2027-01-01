const { load } = require("./theme-harness");

function render(scheme, os) {
  const { FeedstockImage } = load("components/ui/feedstock-image.tsx", {
    react: { useId: () => ":r2:" },
    "react/jsx-runtime": require("react/jsx-runtime"),
    "react-native": { Platform: { OS: os } },
    "expo-image": { Image: "ExpoImage" },
    "react-native-svg": {
      default: "Svg",
      Defs: "Defs",
      Filter: "Filter",
      FeColorMatrix: "Matrix",
      Image: "SvgImage",
    },
    "@/hooks/use-theme-colors": { useThemeColors: () => ({ scheme }) },
  });
  return FeedstockImage({ source: 42, width: 74, height: 60 });
}

test("light feedstocks keep the original image and dimensions", () => {
  const image = render("light", "android");
  expect(image.type).toBe("ExpoImage");
  expect(image.props).toMatchObject({
    source: 42,
    style: { width: 74, height: 60 },
    contentFit: "contain",
    accessible: false,
  });
});

test.each(["android", "ios"])(
  "%s hides the cream matte and keeps cardboard opaque",
  (os) => {
    const svg = render("dark", os);
    const [defs, image] = svg.props.children;
    const filter = defs.props.children;
    expect(image.props).toMatchObject({
      href: 42,
      width: 74,
      height: 60,
      filter: "url(#" + filter.props.id + ")",
    });
    const matrix = filter.props.children.props.values;
    const alpha = (rgb) => {
      const channels = rgb.map((value) =>
        os === "android" ? value / 255 : ((value / 255 + 0.055) / 1.055) ** 2.4,
      );
      return matrix
        .slice(15)
        .reduce(
          (total, coefficient, index) =>
            total + coefficient * (channels[index] ?? 1),
          0,
        );
    };
    expect(alpha([247, 246, 241])).toBeLessThanOrEqual(0);
    expect(alpha([238, 211, 194])).toBeGreaterThanOrEqual(1);
  },
);
