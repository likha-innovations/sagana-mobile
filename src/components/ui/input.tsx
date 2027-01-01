import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { useState, forwardRef, type ReactNode } from "react";
import {
  View,
  TextInput,
  Pressable,
  type TextInputProps,
} from "react-native";
import { Text } from "@/components/ui/text";
import { Eye, EyeOff } from "lucide-react-native";
import { cn, hasEmoji } from "@/lib/utils";

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
  isPassword?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  containerClassName?: string;
  controlClassName?: string;
}

export const Input = forwardRef<TextInput, InputProps>(
  (
    {
      label,
      error,
      hint,
      isPassword = false,
      leadingIcon,
      trailingIcon,
      containerClassName,
      controlClassName,
      secureTextEntry,
      maxLength = 100,
      className,
      onFocus,
      onBlur,
      onChangeText,
      ...props
    },
    ref,
  ) => {
    const palette = useThemeColors();
    const { t, label: display } = useAppTranslation();
    const [showPassword, setShowPassword] = useState(false);
    const [isFocused, setIsFocused] = useState(false);

    const isSecure = isPassword ? !showPassword : secureTextEntry;

    return (
      <View className={cn("w-full mb-3.5", containerClassName)}>
        <View
          className={cn(
            "w-full min-h-14.5 flex-row items-center rounded-2xl border px-4 transition-all py-2",
            error
              ? "border-destructive bg-destructive/5"
              : isFocused
                ? "border-neutral-300 bg-card"
                : "border-border bg-card",
            controlClassName,
          )}
        >
          {leadingIcon && <View className="mr-2.5">{leadingIcon}</View>}

          <View className="flex-1 justify-center">
            {label && (
              <Text className="text-xs text-muted-foreground font-sans">
                {label}
              </Text>
            )}
            <TextInput
              ref={ref}
              placeholderTextColor={palette.muted}
              secureTextEntry={isSecure}
              maxLength={maxLength}
              onChangeText={
                onChangeText
                  ? (text) => {
                      if (hasEmoji(text)) return;
                      onChangeText(text);
                    }
                  : undefined
              }
              onFocus={(e) => {
                setIsFocused(true);
                onFocus?.(e);
              }}
              onBlur={(e) => {
                setIsFocused(false);
                onBlur?.(e);
              }}
              className={cn(
                "text-sm font-medium text-foreground p-0 mt-0.5",
                className,
              )}
              {...props}
            />
          </View>

          {isPassword && (
            <Pressable
              onPress={() => setShowPassword((prev) => !prev)}
              className="p-1.5 -mr-1"
              accessibilityRole="button"
              accessibilityLabel={
                showPassword ? t('common.hidePassword') : t('common.showPassword')
              }
            >
              {showPassword ? (
                <EyeOff size={18} color={palette.icon} />
              ) : (
                <Eye size={18} color={palette.icon} />
              )}
            </Pressable>
          )}

          {trailingIcon && !isPassword && (
            <View className="ml-2.5">{trailingIcon}</View>
          )}
        </View>

        {error ? (
          <Text className="text-sm font-sans text-error-text mt-1">
            {display(error)}
          </Text>
        ) : hint ? (
          <Text className="text-xs font-sans text-muted-foreground mt-1">
            {hint}
          </Text>
        ) : null}
      </View>
    );
  },
);

Input.displayName = "Input";
