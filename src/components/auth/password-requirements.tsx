import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Check } from 'lucide-react-native';
import { cn } from '@/lib/utils';

interface PasswordRequirementsProps {
  password?: string;
  unmetRequirements?: string[];
  hasAttemptedSubmit?: boolean;
}

export function PasswordRequirements({
  password = '',
  unmetRequirements,
  hasAttemptedSubmit = false,
}: PasswordRequirementsProps) {
  const palette = useThemeColors();
  const { label: display } = useAppTranslation();
  // Legacy support if unmetRequirements array is explicitly passed without password
  if (unmetRequirements && unmetRequirements.length > 0 && !password) {
    return (
      <View className="mt-2 w-full pl-2">
        {unmetRequirements.map((req, index) => (
          <View key={index} className="flex-row items-center gap-2 mt-1">
            <View className="w-1.5 h-1.5 rounded-full bg-destructive" />
            <Text className="text-sm font-sans text-error-text leading-6">{display(req)}</Text>
          </View>
        ))}
      </View>
    );
  }

  const rules = [
    {
      id: 'length',
      label: 'At least 12+ characters',
      valid: password.length >= 12,
    },
    {
      id: 'number',
      label: 'Must have a number (0–9)',
      valid: /\d/.test(password),
    },
    {
      id: 'symbol',
      label: 'Must have a special symbol (e.g., !@#$)',
      valid: /[!@#$%^&*(),.?":{}|<>]/.test(password),
    },
  ];

  return (
    <View className="w-full mt-2 pl-1 gap-1.5">
      {rules.map((rule) => {
        const isError = hasAttemptedSubmit && !rule.valid;

        return (
          <View key={rule.id} className="flex-row items-center gap-2">
            {rule.valid ? (
              <View className="w-4 h-4 rounded-full bg-primary/20 items-center justify-center">
                <Check size={11} color={palette.accent} strokeWidth={3} />
              </View>
            ) : isError ? (
              <View className="w-4 h-4 items-center justify-center">
                <View className="w-1.5 h-1.5 rounded-full bg-destructive" />
              </View>
            ) : (
              <View className="w-4 h-4 items-center justify-center">
                <View className="w-1.5 h-1.5 rounded-full bg-muted-foreground" />
              </View>
            )}
            <Text
              className={cn(
                'shrink text-sm leading-5',
                rule.valid
                  ? 'text-brand-accent font-medium'
                  : isError
                  ? 'text-error-text font-sans'
                  : 'text-muted-foreground font-sans'
              )}
            >
              {display(rule.label)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
