import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { View, useWindowDimensions } from "react-native";
import { Text } from "@/components/ui/text";
import { Image } from "expo-image";
import { Sprout } from "lucide-react-native";
import type { BatchFeedstock } from "@/types/batch";
import { getFeedstockImage } from "@/constants/feedstocks";

export function FeedstockGrid({
  feedstocks,
}: {
  feedstocks: BatchFeedstock[];
}) {
  const palette = useThemeColors();
  const { label } = useAppTranslation();
  const { width, fontScale } = useWindowDimensions();
  const columns = fontScale > 1.6 ? 1 : width < 360 || fontScale > 1.2 ? 2 : 3;
  return (
    <View className="flex-row flex-wrap gap-y-8">
      {feedstocks.map((item) => {
        const imageSource = getFeedstockImage(item.name);
        return (
          <View
            key={item.id}
            style={{ width: `${100 / columns}%` }}
            className="items-center gap-2 px-2 py-5"
          >
            {imageSource ? (
              <Image
                source={imageSource}
                style={{ width: 74, height: 60 }}
                contentFit="contain"
                accessible={false}
              />
            ) : (
              <View className="h-15 w-18.5 items-center justify-center">
                <Sprout size={24} color={palette.strong} />
              </View>
            )}
            <View className="gap-1">
              <Text className="text-center text-xs font-sans text-foreground">
                {label(item.name)}
              </Text>
              <Text className="text-center text-xs font-sans text-muted-foreground">
                {item.weightKg} kg
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}
