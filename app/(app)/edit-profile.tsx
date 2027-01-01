import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { useState, useRef, useEffect } from 'react';
import {
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  TouchableWithoutFeedback,
  TouchableOpacity,
} from 'react-native';
import { Text } from '@/components/ui/text';
import { useSafeRouter } from '@/hooks/use-safe-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronLeft, Calendar, Pencil } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { format } from 'date-fns';

import { useToast } from '@/components/ui/toast';

import { useProfile, useUpdateProfile } from '@/hooks/use-profile';
import { useDynamicLayout } from '@/hooks';
import { updateProfileSchema, type UpdateProfileInput } from '@/types/auth';
import { Input } from '@/components/ui/input';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import {
  BirthdayBottomSheet,
  type BirthdayBottomSheetRef,
} from '@/components/auth/birthday-bottom-sheet';

function formatDisplayBirthday(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const date = new Date(trimmed);
  if (!isNaN(date.getTime())) {
    return format(date, 'MMMM d, yyyy');
  }
  return trimmed;
}

function splitName(source?: {
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
} | null) {
  if (source?.firstName != null || source?.lastName != null) {
    return {
      firstName: source.firstName ?? '',
      lastName: source.lastName ?? '',
    };
  }
  const p = (source?.fullName || '').trim().split(/\s+/).filter(Boolean);
  return {
    firstName: p[0] ?? '',
    lastName: p.slice(1).join(' '),
  };
}

export default function EditProfileScreen() {
  const palette = useThemeColors();
  const { t } = useAppTranslation();
  const { insets, stackScrollPadding } = useDynamicLayout();
  const router = useSafeRouter();
  const { data: profile } = useProfile();
  const { mutateAsync: updateProfile, isPending } = useUpdateProfile();

  const birthdaySheetRef = useRef<BirthdayBottomSheetRef>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isBackModalVisible, setIsBackModalVisible] = useState(false);
  const { showToast } = useToast();

  const initialName = splitName(profile);
  const initialFirstName = initialName.firstName;
  const initialLastName = initialName.lastName;

  const barangayName =
    typeof profile?.barangay === 'object' && profile.barangay?.name
      ? profile.barangay.name
      : typeof profile?.barangay === 'string'
        ? profile.barangay
        : '';

  const {
    control,
    handleSubmit,
    setValue,
    reset,
    watch,
    formState: { errors },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      firstName: initialFirstName,
      lastName: initialLastName,
      birthday: formatDisplayBirthday(profile?.birthday),
    },
  });

  useEffect(() => {
    if (profile) {
      const nextName = splitName(profile);
      reset({
        firstName: nextName.firstName,
        lastName: nextName.lastName,
        birthday: formatDisplayBirthday(profile.birthday),
      });
    }
  }, [profile, reset]);

  const onSubmit = async (data: UpdateProfileInput) => {
    Keyboard.dismiss();
    try {
      await updateProfile(data);
      setIsEditing(false);
      if (Platform.OS !== 'web') {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        showToast('Profile updated successfully.', 'success');
      }
    } catch (error) {
      if (Platform.OS !== 'web') {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        showToast('Failed to update profile.', 'error');
      }
    }
  };

  const handleBackPress = () => {
    if (isEditing) {
      setIsBackModalVisible(true);
    } else {
      router.back();
    }
  };

  const handleConfirmGoBack = () => {
    setIsBackModalVisible(false);
    setIsEditing(false);
    router.back();
  };

  const handleCancelGoBack = () => {
    setIsBackModalVisible(false);
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View className="flex-1 bg-background">
          <View
            style={{
              paddingTop: Math.max(insets.top, 48),
              paddingHorizontal: 16,
              paddingBottom: 20,
            }}
            className="flex-row items-center justify-between"
          >
            <View className="flex-row items-center gap-2.5">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleBackPress}
                className="p-2 -ml-2"
              >
                <ChevronLeft size={24} color={palette.icon} />
              </TouchableOpacity>
              <Text className="text-base font-bold text-foreground">
                {t('settings.profileInformation')}
              </Text>
            </View>

            {isEditing ? (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleSubmit(onSubmit)}
                disabled={isPending}
                className="p-2 -mr-2"
              >
                <Text className="text-base font-bold text-brand-accent">{t('common.save')}</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setIsEditing(true)}
                className="p-2 -mr-2"
              >
                <Pencil size={20} color={palette.icon} />
              </TouchableOpacity>
            )}
          </View>

          <ScrollView
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingBottom: stackScrollPadding,
            }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View className="gap-3 mt-4">
              <Controller
                control={control}
                name="firstName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={t('settings.firstName')}
                    placeholder={t('settings.enterFirstName')}
                    maxLength={50}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    value={value}
                    error={errors.firstName?.message}
                    editable={isEditing}
                  />
                )}
              />

              <Controller
                control={control}
                name="lastName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={t('settings.lastName')}
                    placeholder={t('settings.enterLastName')}
                    maxLength={50}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    value={value}
                    error={errors.lastName?.message}
                    editable={isEditing}
                  />
                )}
              />

              <Controller
                control={control}
                name="birthday"
                render={({ field: { value } }) => (
                  <TouchableOpacity
                    activeOpacity={isEditing ? 0.8 : 1}
                    onPress={
                      isEditing
                        ? () => {
                            Keyboard.dismiss();
                            birthdaySheetRef.current?.present();
                          }
                        : undefined
                    }
                  >
                    <View pointerEvents="none">
                      <Input
                        label={t('settings.birthday')}
                        placeholder={t('settings.january12000')}
                        value={formatDisplayBirthday(value)}
                        error={errors.birthday?.message}
                        trailingIcon={<Calendar size={20} color={palette.muted} />}
                        editable={false}
                      />
                    </View>
                  </TouchableOpacity>
                )}
              />

              <Input
                label={t('settings.barangay')}
                placeholder={t('settings.barangay')}
                value={barangayName}
                editable={false}
              />
            </View>
          </ScrollView>
        </View>
      </TouchableWithoutFeedback>

      <BirthdayBottomSheet
        ref={birthdaySheetRef}
        value={watch('birthday') || ''}
        onConfirm={(formattedDate) => {
          setValue('birthday', formattedDate, { shouldValidate: true });
        }}
      />

      <ConfirmModal
        visible={isBackModalVisible}
        title={t('settings.goBack')}
        description={t('settings.yourDetailsWonTBeSaved')}
        cancelText={t('common.cancel')}
        confirmText={t('settings.yesGoBack')}
        onCancel={handleCancelGoBack}
        onConfirm={handleConfirmGoBack}
      />
    </KeyboardAvoidingView>
  );
}
