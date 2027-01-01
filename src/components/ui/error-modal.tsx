import { useAppTranslation } from '@/i18n/use-app-translation';
import { Modal, View, ScrollView, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';

export interface ErrorModalProps {
  visible: boolean;
  title?: string;
  description?: string;
  buttonText?: string;
  onClose: () => void;
}

export function ErrorModal({
  visible,
  title = 'An error occurred',
  description = 'Try again later.',
  buttonText = 'Okay',
  onClose,
}: ErrorModalProps) {
  const { label: display } = useAppTranslation();
  const handleClose = () => {
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <Pressable
        onPress={handleClose}
        className="flex-1 bg-black/45 justify-center items-center px-6"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="w-full max-w-80 bg-card rounded-3xl p-6 items-center shadow-2xl border border-border/40"
        >
          <ScrollView style={{ flexGrow: 0 }}>
          <Text className="text-base font-bold text-foreground text-center">
            {display(title)}
          </Text>
          <Text className="text-sm font-sans text-muted-foreground text-center mt-1.5 mb-6 leading-relaxed">
            {display(description)}
          </Text>
          </ScrollView>
          <Pressable
            onPress={handleClose}
            className="w-full min-h-11 py-2 rounded-full bg-primary items-center justify-center active:opacity-90"
            accessibilityRole="button"
          >
            <Text className="text-sm font-bold text-primary-foreground">
              {display(buttonText)}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
