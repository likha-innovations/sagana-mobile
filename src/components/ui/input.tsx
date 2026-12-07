import { useState, forwardRef, type ReactNode } from "react";
import {
  View,
  TextInput,
  Pressable,
  type TextInputProps,
} from "react-native";
import { Text } from "@/components/ui/text";
import { Eye, EyeOff } from "lucide-react-native";
import { colors } from "@/constants";
import { cn, hasEmoji, stripEmojis } from "@/lib/utils";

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
    const [showPassword, setShowPassword] = useState(false);
    const [isFocused, setIsFocused] = useState(false);

    const isSecure = isPassword ? !showPassword : secureTextEntry;
    const blockEmoji = Boolean(isPassword || secureTextEntry);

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
              placeholderTextColor={colors.gray.textIcon}
              secureTextEntry={isSecure}
              maxLength={maxLength}
              onChangeText={
                onChangeText
                  ? (text) => {
                      // ponytail: only strip when emoji present so normal Android typing doesn't reset cursor
                      onChangeText(blockEmoji && hasEmoji(text) ? stripEmojis(text) : text);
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
                showPassword ? "Hide password" : "Show password"
              }
            >
              {showPassword ? (
                <EyeOff size={18} color={colors.semantic.foreground} />
              ) : (
                <Eye size={18} color={colors.semantic.foreground} />
              )}
            </Pressable>
          )}

          {trailingIcon && !isPassword && (
            <View className="ml-2.5">{trailingIcon}</View>
          )}
        </View>

        {error ? (
          <Text className="text-sm font-sans text-destructive mt-1">
            {error}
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
