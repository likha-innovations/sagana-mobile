import { useAppTranslation } from '@/i18n/use-app-translation';
import React, { useRef, useState } from 'react';
import { View, TextInput } from 'react-native';
import { cn, hasEmoji } from '@/lib/utils';
import { changeOtpCode } from '@/lib/otp-input';

interface OtpInputGroupProps {
  code: string;
  onChangeCode: (code: string) => void;
  hasError?: boolean;
}


export function OtpInputGroup({ code, onChangeCode, hasError = false }: OtpInputGroupProps) {
  const { t } = useAppTranslation();
  const inputRefs = useRef<(TextInput | null)[]>([]);
  const selections = useRef<({ start: number; end: number } | undefined)[]>([]);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  const handleCharChange = (text: string, index: number) => {
    if (hasEmoji(text)) return;
    const cleaned = text.replace(/[^0-9]/g, '');
    if (cleaned.length > 0) {
      onChangeCode(changeOtpCode(code, text, index, selections.current[index]));

      const previous = code[index]?.trim();
      const selection = selections.current[index];
      const replacing = previous && cleaned.length > 1 && !(selection && selection.start !== selection.end) &&
        (cleaned.startsWith(previous) || cleaned.endsWith(previous));
      inputRefs.current[cleaned.length >= 6 ? 5 : Math.min(index + cleaned.length - (replacing ? 1 : 0), 5)]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace') {
      const codeArr = code.padEnd(6, ' ').split('');
      if (codeArr[index] && codeArr[index] !== ' ') {
        codeArr[index] = ' ';
        onChangeCode(codeArr.join('').trimEnd());
      } else if (index > 0) {
        inputRefs.current[index - 1]?.focus();
        const prevArr = code.padEnd(6, ' ').split('');
        prevArr[index - 1] = ' ';
        onChangeCode(prevArr.join('').trimEnd());
      }
    }
  };

  return (
    <View className="w-full flex-row justify-between items-center max-w-95">
      {[0, 1, 2, 3, 4, 5].map((index) => {
        const digit = code[index] || '';
        const isFocused = focusedIndex === index;
        return (
          <TextInput
            key={index}
            ref={(ref) => {
              inputRefs.current[index] = ref;
            }}
            value={digit}
            onChangeText={(text) => handleCharChange(text, index)}
            onSelectionChange={(event) => { selections.current[index] = event.nativeEvent.selection; }}
            onKeyPress={(e) => handleKeyPress(e, index)}
            onFocus={() => setFocusedIndex(index)}
            onBlur={() => setFocusedIndex(null)}
            inputMode="numeric"
            keyboardType="number-pad"
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            accessibilityLabel={t('auth.oneTimeCodeDigitOf6', { position: index + 1 })}
            textAlign="center"
            className={cn(
              'w-13 h-15.25 rounded-2xl border-[1.5px] bg-background text-2xl font-bold text-foreground',
              hasError
                ? 'border-destructive text-destructive'
                : isFocused || digit
                  ? 'border-foreground/50'
                  : 'border-input'
            )}
          />
        );
      })}
    </View>
  );
}
