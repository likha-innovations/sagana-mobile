import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { forwardRef, useCallback, useEffect, useRef, useState } from "react";
import {
  BackHandler,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import {
  BottomSheetModal,
  BottomSheetBackdrop,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet";
import { ChevronRight } from "lucide-react-native";
import { useDynamicLayout } from "@/hooks/use-layout";
import { Button } from "./button";

interface FilterBottomSheetProps {
  selectedFilter: string;
  onSelectFilter: (filter: string) => void;
  options?: string[];
  renderLabel?: (value: string) => string;
  onApply?: (filter: string) => void;
  onDismiss?: () => void;
}
export const FilterBottomSheet = forwardRef<
  BottomSheetModal,
  FilterBottomSheetProps
>(
  (
    {
      selectedFilter,
      renderLabel = (value) => value,
      onSelectFilter,
      options = ["Per day", "Per week", "Per month"],
      onApply,
      onDismiss,
    },
    ref,
  ) => {
    const palette = useThemeColors();
    const { t } = useAppTranslation();
    const modal = useRef<BottomSheetModal>(null);
    const { stackScrollPadding, headerPaddingTop } = useDynamicLayout();
    const { height } = useWindowDimensions();
    const [draft, setDraft] = useState(selectedFilter);
    const [open, setOpen] = useState(false);
    useEffect(() => {
      if (!open) return;
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          modal.current?.dismiss();
          return true;
        },
      );
      return () => subscription.remove();
    }, [open]);
    const backdrop = useCallback(
      (props: BottomSheetBackdropProps) => (
        <BottomSheetBackdrop
          {...props}
          disappearsOnIndex={-1}
          appearsOnIndex={0}
          pressBehavior="close"
          opacity={0.4}
        />
      ),
      [],
    );
    const selection = onApply ? draft : selectedFilter;
    return (
      <BottomSheetModal
        ref={(value) => {
          modal.current = value;
          if (typeof ref === "function") ref(value);
          else if (ref) ref.current = value;
        }}
        enableDynamicSizing
        maxDynamicContentSize={height - headerPaddingTop}
        onChange={(index) => {
          setOpen(index >= 0);
          if (index >= 0) setDraft(selectedFilter);
        }}
        onDismiss={() => {
          setOpen(false);
          onDismiss?.();
        }}
        backdropComponent={backdrop}
        enablePanDownToClose
        backgroundStyle={{
          backgroundColor: palette.canvas,
          borderRadius: 32,
        }}
        handleIndicatorStyle={{
          backgroundColor: palette.border,
          width: 40,
        }}
      >
        <BottomSheetScrollView
          contentContainerStyle={{
            paddingTop: 16,
            paddingBottom: stackScrollPadding,
          }}
        >
          {options.map((option) => (
            <Pressable
              key={renderLabel(option)}
              accessibilityRole="radio"
              accessibilityState={{ selected: selection === option }}
              onPress={() =>
                onApply ? setDraft(option) : onSelectFilter(option)
              }
              className={
                selection === option
                  ? "min-h-12 justify-center bg-selection px-8 py-3"
                  : "min-h-12 justify-center px-8 py-3"
              }
            >
              <Text
                className={
                  selection === option
                    ? "text-sm font-bold text-foreground"
                    : "text-sm font-sans text-foreground"
                }
              >
                {renderLabel(option)}
              </Text>
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            onPress={() => onSelectFilter("Custom range")}
            className="min-h-12 flex-row items-center justify-between px-8 py-3"
          >
            <Text className="shrink text-sm font-sans text-foreground">
              {t('common.filterByDateRange')}
            </Text>
            <ChevronRight size={20} color={palette.icon} />
          </Pressable>
          <View className="mt-4 px-4">
            <Button
              onPress={() => {
                onApply?.(draft);
                modal.current?.dismiss();
              }}
              size="lg"
            >
              <Text className="text-sm font-bold text-primary-foreground">
                {t('common.applyFilter')}
              </Text>
            </Button>
          </View>
        </BottomSheetScrollView>
      </BottomSheetModal>
    );
  },
);
FilterBottomSheet.displayName = "FilterBottomSheet";
