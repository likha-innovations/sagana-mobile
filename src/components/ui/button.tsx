import { useThemeColors } from "@/hooks/use-theme-colors";
import { forwardRef, type ReactNode, type ElementRef } from 'react';
import {
  Pressable,
  ActivityIndicator,
  Platform,
  type PressableProps,
} from 'react-native';
import { Text } from '@/components/ui/text';
import { cva, type VariantProps } from 'class-variance-authority';
import * as Haptics from 'expo-haptics';
import { usePressGuard } from '@/hooks/use-press-guard';
import { DEFAULT_PRESS_COOLDOWN_MS } from '@/lib/press-guard';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'w-full flex-row items-center justify-center rounded-full transition-all active:opacity-85 disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary active:opacity-90 shadow-sm shadow-primary/20',
        secondary: 'bg-secondary active:opacity-90',
        outline: 'border border-border bg-background active:bg-muted',
        destructive: 'bg-destructive active:opacity-90 shadow-sm shadow-destructive/20',
        ghost: 'bg-transparent active:bg-muted',
        link: 'bg-transparent underline-offset-4',
      },
      size: {
        default: 'min-h-12 px-5 py-3',
        sm: 'min-h-10 px-3.5',
        lg: 'min-h-14 px-8',
        icon: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export const buttonTextVariants = cva('shrink font-semibold text-center select-none', {
  variants: {
    variant: {
      default: 'text-primary-foreground',
      secondary: 'text-secondary-foreground',
      outline: 'text-foreground',
      destructive: 'text-destructive-foreground',
      ghost: 'text-foreground',
      link: 'text-brand-accent underline',
    },
    size: {
      default: 'text-base',
      sm: 'text-sm',
      lg: 'text-lg',
      icon: 'text-base',
    },
  },
  defaultVariants: {
    variant: 'default',
    size: 'default',
  },
});

export interface ButtonProps
  extends PressableProps,
    VariantProps<typeof buttonVariants> {
  children?: ReactNode;
  title?: string;
  loading?: boolean;
  haptic?: boolean;
  className?: string;
  textClassName?: string;
  maxFontSizeMultiplier?: number | null;
  cooldownMs?: number;
}

export const Button = forwardRef<ElementRef<typeof Pressable>, ButtonProps>(
  (
    {
      children,
      title,
      variant,
      size,
      loading = false,
      disabled = false,
      haptic = false,
      className,
      textClassName,
      maxFontSizeMultiplier = 1.3,
      cooldownMs = DEFAULT_PRESS_COOLDOWN_MS,
      onPress,
      ...props
    },
    ref
  ) => {
    const palette = useThemeColors();
    const guardPress = usePressGuard(cooldownMs);
    const guardedPress = guardPress((e: any) => {
      if (haptic && Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      return onPress?.(e);
    });

    const handlePress = (e: any) => {
      if (loading || disabled) return;
      guardedPress(e);
    };

    return (
      <Pressable
        ref={ref}
        onPress={handlePress}
        disabled={disabled || loading}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {loading ? (
          <ActivityIndicator
            size="small"
            color={variant === 'outline' || variant === 'ghost' ? palette.accent : '#FAF9EE'}
          />
        ) : typeof children === 'string' || title ? (
          <Text
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            className={cn(buttonTextVariants({ variant, size }), textClassName)}
          >
            {title ?? children}
          </Text>
        ) : (
          children
        )}
      </Pressable>
    );
  }
);

Button.displayName = 'Button';
