import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { useState, useEffect, type RefObject, type ReactNode } from 'react';
import { View, TextInput, Pressable, useWindowDimensions, type TextInputProps } from 'react-native';
import { Text } from '@/components/ui/text';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import { Eye, EyeOff, CircleAlert, X } from 'lucide-react-native';
import { cn, hasEmoji } from '@/lib/utils';

export interface FloatingInputFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  isPassword?: boolean;
  clearable?: boolean;
  hasError?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: () => void;
  inputRef?: RefObject<TextInput | null>;
  editable?: boolean;
  maxLength?: number;
  onPress?: () => void;
  trailingIcon?: ReactNode;
  onTrailingPress?: () => void;
}

export function FloatingInputField({
  label,
  value,
  onChangeText,
  placeholder,
  isPassword = false,
  clearable = false,
  hasError = false,
  keyboardType = 'default',
  autoCapitalize = 'none',
  returnKeyType,
  onSubmitEditing,
  inputRef,
  editable = true,
  maxLength = 100,
  onPress,
  trailingIcon,
  onTrailingPress,
}: FloatingInputFieldProps) {
  const palette = useThemeColors();
  const { t } = useAppTranslation();
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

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

  const handleContainerPress = () => {
    if (onPress) {
      onPress();
      return;
    }
    if (editable) {
      inputRef?.current?.focus();
    }
  };

  const handleChangeText = (text: string) => {
    if (hasEmoji(text)) return;
    onChangeText(text);
  };

  return (
    <Pressable
      onPress={handleContainerPress}
      className={cn(
        stacked ? 'min-h-14.5 py-2' : 'h-14.5',
        'w-full rounded-2xl border-[1.5px] px-5 flex-row items-center justify-between bg-background transition-colors',
        hasError
          ? 'border-destructive bg-destructive/[0.03]'
          : isFocused
            ? 'border-foreground/50'
            : 'border-input',
        !editable && 'opacity-60',
      )}
    >
      <View className={cn('flex-1 justify-center relative', !stacked && 'h-full')}>
        {stacked ? (
          <Text className={cn('text-sm font-sans', hasError ? 'text-error-text' : 'text-muted-foreground')}>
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
                hasError
                  ? 'text-error-text font-medium'
                  : 'text-muted-foreground font-sans'
              )}
            >
              {label}
            </Text>
          </Animated.View>
        )}

        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={handleChangeText}
          placeholder={isFloating ? placeholder : undefined}
          placeholderTextColor={palette.hint}
          secureTextEntry={isPassword && !showPassword}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          editable={editable}
          maxLength={maxLength}
          pointerEvents={editable ? 'auto' : 'none'}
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

        {trailingIcon && !isPassword && (!clearable || !hasValue || !isFocused || !editable) && (
          onTrailingPress ? (
            <Pressable
              onPress={onTrailingPress}
              hitSlop={8}
              className="p-1"
              accessibilityRole="button"
            >
              {trailingIcon}
            </Pressable>
          ) : (
            <View className="p-1 pointer-events-none">
              {trailingIcon}
            </View>
          )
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
              <EyeOff size={18} color={hasError ? '#E84C4C' : palette.icon} />
            ) : (
              <Eye size={18} color={hasError ? '#E84C4C' : palette.icon} />
            )}
          </Pressable>
        )}
        
        {hasError && (
          <View className="p-1 pointer-events-none">
            <CircleAlert size={18} color="#E84C4C" />
          </View>
        )}
      </View>
    </Pressable>
  );
}
