import { Button } from "@/components/ui/button";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { Modal, ScrollView, View, Pressable } from "react-native";
import { AlertCircle } from "lucide-react-native";
import { Text } from "@/components/ui/text";

export interface ConfirmModalProps {
  visible: boolean;
  pending?: boolean;
  pendingText?: string;
  confirmDisabled?: boolean;
  singleButton?: boolean;
  warningText?: string;
  title: string;
  description: string;
  cancelText?: string;
  confirmText?: string;
  isDestructive?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmModal({
  visible,
  pending = false,
  pendingText = "Please wait…",
  confirmDisabled = false,
  singleButton = false,
  warningText,
  title,
  description,
  cancelText = "Cancel",
  confirmText = "Confirm",
  isDestructive = false,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  const { label: display } = useAppTranslation();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!pending) onCancel();
      }}
    >
      <Pressable
        onPress={() => {
          if (!pending) onCancel();
        }}
        className="flex-1 bg-black/45 justify-center items-center px-6"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="w-full max-w-89 bg-card rounded-2xl p-6 items-center shadow-2xl border border-border/40"
        >
          <ScrollView style={{ flexGrow: 0 }}>
          <Text className="text-base font-bold text-foreground text-center">
            {display(title)}
          </Text>
          <Text className="text-sm font-sans text-foreground text-center mt-1.5 mb-6 leading-relaxed">
            {display(description)}
          </Text>

          {warningText ? (
            <View className="w-full flex-row items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-2.5 mb-5">
              <AlertCircle size={16} color="#E84C4C" style={{ marginTop: 2, flexShrink: 0 }} />
              <Text className="flex-1 text-sm font-sans text-destructive leading-relaxed">
                {warningText}
              </Text>
            </View>
          ) : null}

          </ScrollView>
          <View className="flex-row flex-wrap items-center w-full gap-3">
            {!singleButton && (
              <Button
                variant="secondary"
                onPress={onCancel}
                disabled={pending}
                accessibilityRole="button"
                accessibilityState={{ disabled: pending }}
                className="grow basis-28 w-auto h-auto min-h-12"
                textClassName="text-sm font-bold"
              >
                {display(cancelText)}
              </Button>
            )}
            <Button
              variant={singleButton ? "secondary" : isDestructive ? "destructive" : "default"}
              onPress={onConfirm}
              disabled={pending || confirmDisabled}
              accessibilityRole="button"
              accessibilityState={{ disabled: pending || confirmDisabled, busy: pending }}
              className="grow basis-28 w-auto h-auto min-h-12"
              textClassName="text-sm font-bold"
            >
              {display(pending ? pendingText : confirmText)}
            </Button>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
