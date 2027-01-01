import { useId } from "react";
import { Platform, type ImageSourcePropType } from "react-native";
import { Image } from "expo-image";
import Svg, {
  Defs,
  FeColorMatrix,
  Filter,
  Image as SvgImage,
} from "react-native-svg";
import { useThemeColors } from "@/hooks/use-theme-colors";

// The six catalog PNGs have a flat #F7F6F1 matte. Fade only near-matte
// pixels using green and blue, keeping warm cardboard and vegetable colors.
// Android's ColorMatrix uses sRGB, while Core Image works in linear RGB.
const cutoff = Platform.OS === "android" ? 0.95 : 0.89;
// prettier-ignore
const matte = [
  1,  0,  0,           0, 0,
  0,  1,  0,           0, 0,
  0,  0,  1,           0, 0,
  0, -8, -8, 16 * cutoff, 0,
];

interface Props {
  source: ImageSourcePropType;
  width: number;
  height: number;
}

export function FeedstockImage({ source, width, height }: Props) {
  const { scheme } = useThemeColors();
  const filterId = "feedstock" + useId().replace(/[^a-zA-Z0-9_-]/g, "");

  if (scheme === "light") {
    return (
      <Image
        source={source}
        style={{ width, height }}
        contentFit="contain"
        accessible={false}
      />
    );
  }

  return (
    <Svg width={width} height={height} accessible={false} pointerEvents="none">
      <Defs>
        <Filter id={filterId}>
          <FeColorMatrix type="matrix" values={matte} />
        </Filter>
      </Defs>
      <SvgImage
        href={source}
        width={width}
        height={height}
        preserveAspectRatio="xMidYMid meet"
        filter={`url(#${filterId})`}
      />
    </Svg>
  );
}
