import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  Pressable,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputProps,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { CircleAlert, Eye, EyeOff, X } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { cn, hasEmoji } from '@/lib/utils';

export interface FloatingInputProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onBlur?: () => void;
  isPassword?: boolean;
  clearable?: boolean;
  hasError?: boolean;
  error?: string;
  editable?: boolean;
  maxLength?: number;
  keyboardType?: TextInputProps['keyboardType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: () => void;
  inputRef?: RefObject<TextInput | null>;
  containerClassName?: string;
}

export function FloatingInput({
  label,
  value,
  onChangeText,
  onBlur,
  isPassword = false,
  clearable = false,
  hasError = false,
  error,
  editable = true,
  maxLength = 100,
  keyboardType = 'default',
  autoCapitalize = 'none',
  returnKeyType,
  onSubmitEditing,
  inputRef,
  containerClassName,
}: FloatingInputProps) {
  const palette = useThemeColors();
  const { t, label: display } = useAppTranslation();
  const internalRef = useRef<TextInput | null>(null);
  const resolvedRef = inputRef ?? internalRef;
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const isInvalid = hasError || Boolean(error);
  const hasValue = value.length > 0;
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 360 || fontScale > 1.15 || label.length > 21;
  const isFloating = isFocused || hasValue;

  const floatProgress = useSharedValue(hasValue ? 1 : 0);

  useEffect(() => {
    floatProgress.value = withTiming(isFloating ? 1 : 0, {
      duration: 170,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
    });
  }, [isFloating, floatProgress]);

  const animatedLabelStyle = useAnimatedStyle(() => {
    const translateY = interpolate(floatProgress.value, [0, 1], [0, -10]);
    const scale = interpolate(floatProgress.value, [0, 1], [1, 0.78]);

    return {
      transform: [{ translateY }, { scale }],
      transformOrigin: 'left center',
    };
  });

  return (
    <View className={cn('w-full', containerClassName)}>
      <Pressable
        onPress={() => {
          if (editable) resolvedRef.current?.focus();
        }}
        className={cn(
          stacked ? 'min-h-14.5 py-2' : 'h-14.5',
          'w-full rounded-2xl border-[1.5px] px-5 flex-row items-center justify-between bg-background transition-colors',
          isInvalid
            ? 'border-destructive bg-destructive/[0.03]'
            : isFocused
              ? 'border-foreground'
              : 'border-input',
          !editable && 'opacity-60',
        )}
      >
        <View className={cn('flex-1 justify-center relative', !stacked && 'h-full')}>
          {stacked ? (
            <Text className={cn('text-sm font-sans', isInvalid ? 'text-error-text' : 'text-muted-foreground')}>
              {label}
            </Text>
          ) : (
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: 'absolute',
                  left: 0,
                  top: 19,
                },
                animatedLabelStyle,
              ]}
            >
              <Text
                className={cn(
                  'text-sm select-none',
                  isInvalid
                    ? 'text-error-text font-medium'
                    : 'text-muted-foreground font-sans',
                )}
              >
                {label}
              </Text>
            </Animated.View>
          )}

          <TextInput
            ref={resolvedRef}
            value={value}
            onChangeText={(text) => {
              if (hasEmoji(text)) return;
              onChangeText(text);
            }}
            editable={editable}
            maxLength={maxLength}
            placeholderTextColor={isInvalid ? '#E84C4C' : palette.hint}
            secureTextEntry={isPassword && !showPassword}
            keyboardType={keyboardType}
            autoCapitalize={autoCapitalize}
            returnKeyType={returnKeyType}
            onSubmitEditing={onSubmitEditing}
            onFocus={() => setIsFocused(true)}
            onBlur={() => {
              setIsFocused(false);
              onBlur?.();
            }}
            style={{
              paddingTop: !stacked && isFloating ? 14 : 0,
            }}
            accessibilityLabel={label}
            className={cn('text-sm font-sans text-foreground p-0 m-0 w-full', !stacked && 'h-full')}
          />
        </View>

        {/* Trailing Icons */}
        <View className="flex-row items-center gap-1 -mr-1">
          {clearable && hasValue && isFocused && editable && (
            <Pressable
              onPress={() => onChangeText('')}
              hitSlop={8}
              className="p-1"
              accessibilityRole="button"
              accessibilityLabel={t('common.clearInput')}
            >
              <X size={16} color={palette.icon} />
            </Pressable>
          )}

          {isPassword && hasValue && (
            <Pressable
              onPress={() => setShowPassword((prev) => !prev)}
              hitSlop={8}
              className="p-1"
              accessibilityRole="button"
              accessibilityLabel={showPassword ? t('common.hidePassword') : t('common.showPassword')}
            >
              {showPassword ? (
                <EyeOff size={18} color={palette.icon} />
              ) : (
                <Eye size={18} color={palette.icon} />
              )}
            </Pressable>
          )}

          {isInvalid && (
            <View className="p-1">
              <CircleAlert size={18} color="#E84C4C" />
            </View>
          )}
        </View>
      </Pressable>

      {error ? (
        <Text className="text-sm font-sans text-error-text mt-1 ml-1">
          {display(error)}
        </Text>
      ) : null}
    </View>
  );
}
