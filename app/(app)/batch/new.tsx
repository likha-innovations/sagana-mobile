import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  BackHandler,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { Text } from '@/components/ui/text';
import {
  BottomSheetModal,
  BottomSheetView,
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useSafeRouter } from '@/hooks/use-safe-router';
import { ChevronLeft, ChevronDown, Sprout } from 'lucide-react-native';
import { Image } from 'expo-image';
import LottieView from 'lottie-react-native';
import * as Haptics from 'expo-haptics';
import { toast } from 'burnt';

import { useDynamicLayout } from '@/hooks/use-layout';
import { useMachines } from '@/hooks/use-machines';
import { useFeedstocks, useCreateCompostBatch, useCompostBatches } from '@/hooks/use-batches';
import { MIN_BATCH_WEIGHT_KG, MAX_BATCH_WEIGHT_KG } from '@/types/batch';
import { getFeedstockImage } from '@/constants/feedstocks';
import { SuccessScreen } from '@/components/ui/success-screen';
import { ProgressBar } from '@/components/ui/progress-bar';
import { StepTransition, type StepDirection } from '@/components/ui/step-transition';

type WizardStep = 1 | 2 | 3 | 4 | 5;

interface SelectedFeedstockState {
  [feedstockId: string]: string; // weight string entered by user
}

export default function NewBatchScreen() {
  const palette = useThemeColors();
  const { t, label: display } = useAppTranslation();
  const router = useSafeRouter();
  const params = useLocalSearchParams<{ machineId?: string }>();
  const { insets, headerPaddingTop, stackScrollPadding } = useDynamicLayout();
  const { width, fontScale } = useWindowDimensions();
  const columns = fontScale > 1.5 ? 1 : width < 340 || fontScale > 1.2 ? 2 : 3;

  const [step, setStep] = useState<WizardStep>(1);
  const [selectedMachineId, setSelectedMachineId] = useState<string>(params.machineId ?? '');
  const machineModalRef = useRef<BottomSheetModal>(null);
  const [machineError, setMachineError] = useState<string | null>(null);

  const machineModalSnapPoints = useMemo(() => ['42%'], []);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.5}
        pressBehavior="close"
      />
    ),
    []
  );

  const [selectedFeedstocks, setSelectedFeedstocks] = useState<SelectedFeedstockState>({});
  const [stepDirection, setStepDirection] = useState<StepDirection>('forward');

  const navigateStep = useCallback((next: WizardStep, direction: StepDirection) => {
    setStepDirection(direction);
    setStep(next);
  }, []);

  const { data: machines = [], isLoading: isMachinesLoading } = useMachines();
  const batches = useCompostBatches();
  const { data: feedstocks = [], isLoading: isFeedstocksLoading, isError: isFeedstocksError, refetch: refetchFeedstocks } = useFeedstocks();
  const createBatchMutation = useCreateCompostBatch();

  useFocusEffect(
    useCallback(() => {
      void batches.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [batches.refetch])
  );

  // Pre-select machine if passed via search params
  useEffect(() => {
    if (params.machineId) {
      setSelectedMachineId(params.machineId);
    }
  }, [params.machineId]);

  // Android hardware back handler: decrement step or exit screen
  useEffect(() => {
    const onBackPress = () => {
      if (step > 1 && step < 5) {
        navigateStep((step - 1) as WizardStep, 'back');
        return true;
      }
      if (step === 5) {
        router.replace('/(app)/(tabs)');
        return true;
      }
      return false;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, [step, router]);

  const selectedMachine = useMemo(
    () => machines.find((m) => m.id === selectedMachineId),
    [machines, selectedMachineId]
  );

  // Order available/online machines at the top of the compost machine selector
  const sortedMachines = useMemo(() => {
    const getRank = (m: (typeof machines)[number]) => {
      const hasActiveBatch = batches.data?.some(
        (batch) => batch.machineId === m.id && batch.status === 'active'
      );
      if (m.status !== 'offline' && !hasActiveBatch && !batches.isError) return 0;
      if (m.status !== 'offline') return 1;
      return 2;
    };
    return machines
      .filter((m) => !m.removedAt)
      .sort((a, b) => {
        const rankDiff = getRank(a) - getRank(b);
        if (rankDiff !== 0) return rankDiff;
        return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      });
  }, [machines, batches.data, batches.isError]);

  const { totalWeightKg, hasMalformedWeight } = useMemo(() => {
    let total = 0;
    let malformed = false;
    for (const value of Object.values(selectedFeedstocks)) {
      if (value === '') continue;
      if (value === '.') {
        malformed = true;
        continue;
      }
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) {
        malformed = true;
        continue;
      }
      if (parsed > 0) total += parsed;
    }
    return {
      totalWeightKg: Math.round(total * 100) / 100,
      hasMalformedWeight: malformed,
    };
  }, [selectedFeedstocks]);

  const weightError = useMemo(() => {
    if (totalWeightKg > MAX_BATCH_WEIGHT_KG) {
      return t('batches.maximumCapacityReachedKgMaxTotalFeedstockWeight', { maxKg: MAX_BATCH_WEIGHT_KG });
    }
    if (totalWeightKg > 0 && totalWeightKg < MIN_BATCH_WEIGHT_KG) {
      return t('batches.minimumTotalFeedstockWeightIsKg', { minKg: MIN_BATCH_WEIGHT_KG });
    }
    return null;
  }, [totalWeightKg, t]);

  const isStep3Valid =
    !hasMalformedWeight &&
    totalWeightKg >= MIN_BATCH_WEIGHT_KG &&
    totalWeightKg <= MAX_BATCH_WEIGHT_KG;

  // Handlers
  const handleBack = () => {
    if (step > 1 && step < 5) {
      navigateStep((step - 1) as WizardStep, 'back');
    } else {
      router.back();
    }
  };

  const handleStep1Next = () => {
    if (!selectedMachineId) {
      setMachineError('Please select a machine');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setMachineError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigateStep(2, 'forward');
  };

  const handleStep2Next = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigateStep(3, 'forward');
  };

  const handleWeightChange = (feedstockId: string, text: string) => {
    if (!/^\d*\.?\d*$/.test(text)) return;
    setSelectedFeedstocks((prev) => ({
      ...prev,
      [feedstockId]: text,
    }));
  };

  const handleStep3Next = () => {
    if (!isStep3Valid) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigateStep(4, 'forward');
  };

  const handleStep4Submit = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const items = Object.entries(selectedFeedstocks).filter(([, weight]) => Number(weight) > 0).map(([id, weightStr]) => ({
        id,
        weight: Number(weightStr),
      }));

      await createBatchMutation.mutateAsync({
        machineId: selectedMachineId,
        feedstocks: items,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      navigateStep(5, 'forward');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create batch';
      toast({
        title: t('batches.batchCreationFailed'),
        message,
        preset: 'error',
      });
    }
  };

  const handleGoToHome = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.replace('/(app)/(tabs)');
  };

  if (step === 5) {
    return (
      <SuccessScreen
        title={t('batches.batchHasBeenStarted')}
        description={t('batches.yourCompostBatchHasBeenInitializedYouCan')}
        buttonText={t('common.done')}
        alignText="left"
        mascotWidth={332}
        mascotHeight={259}
        onButtonPress={handleGoToHome}
      />
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-background"
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View className="flex-1 px-6" style={{ paddingTop: headerPaddingTop }}>
          {/* Header & Progress Indicator (Steps 1-4) */}
          {step < 5 && (
            <View className="flex-row items-center justify-between mb-8 relative h-10">
              <TouchableOpacity
                onPress={handleBack}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                className="z-10"
              >
                <ChevronLeft size={24} color={palette.icon} />
              </TouchableOpacity>

              <View className="absolute inset-x-0 items-center justify-center pointer-events-none">
                <ProgressBar activeStep={step} totalSteps={4} />
              </View>

              <View className="w-6" />
            </View>
          )}

          <StepTransition stepKey={step} direction={stepDirection} className="flex-1">
          {/* STEP 1: Select Available Machine */}
          {step === 1 && (
            <View className="flex-1 justify-between" style={{ paddingBottom: stackScrollPadding }}>
              <View>
                <Text className="text-xl font-bold text-foreground">
                  {t('batches.selectAvailableMachine')}
                </Text>
                <Text className="text-sm font-sans text-foreground mt-1 mb-8">
                  {t('batches.selectAMachineWhereYouWantToStart')}
                </Text>

                {/* Dropdown Input */}
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    void batches.refetch();
                    machineModalRef.current?.present();
                  }}
                  className={`h-14.5 rounded-2xl border-[1.5px] px-4 flex-row items-center justify-between bg-card ${
                    machineError ? 'border-destructive' : 'border-border'
                  }`}
                >
                  <Text
                    className={`text-sm ${
                      selectedMachine
                        ? 'font-medium text-foreground'
                        : 'font-sans text-muted-foreground'
                    }`}
                  >
                    {selectedMachine ? selectedMachine.name : t('batches.machine')}
                  </Text>
                  <ChevronDown
                    size={20}
                    color={machineError ? '#E84C4C' : palette.muted}
                  />
                </TouchableOpacity>

                {/* Inline Error Helper */}
                {machineError && (
                  <Text className="text-sm font-sans text-error-text mt-1">
                    {display(machineError)}
                  </Text>
                )}
              </View>

              {/* Next Button */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleStep1Next}
                className="h-11.25 rounded-full bg-primary items-center justify-center"
              >
                <Text className="text-sm font-bold text-[#FAF9EE]">{t('common.next')}</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* STEP 2: Machine Turned On Check */}
          {step === 2 && (
            <View className="flex-1 justify-between" style={{ paddingBottom: stackScrollPadding }}>
              <View>
                <Text className="text-xl font-bold text-foreground">
                  {t('batches.makeSureYourMachineIsOn')}
                </Text>
                <Text className="text-sm font-sans text-foreground mt-1 mb-8">
                  {t('batches.beforeYouCreateACompostBatchMakeSure')}
                </Text>
              </View>

              <View className="h-65 w-full items-center justify-center my-auto">
                <LottieView
                  source={require('@/assets/icons/mascot/onboarding/sagana_mascot_machine.lottie')}
                  autoPlay
                  loop
                  cacheComposition
                  renderMode="HARDWARE"
                  hardwareAccelerationAndroid
                  style={{ width: '100%', height: '100%' }}
                />
              </View>

              {/* Action Button */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleStep2Next}
                className="h-11.25 rounded-full bg-primary items-center justify-center"
              >
                <Text className="text-sm font-bold text-[#FAF9EE]">
                  {t('batches.myMachineIsNowTurnedOn')}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* STEP 3: Feedstocks Checklist & Weight Inputs */}
          {step === 3 && (
            <View className="flex-1">
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: stackScrollPadding + 96 }}
              >
                <Text className="text-xl font-bold text-foreground">
                  {t('batches.whatAreYourFeedstocks')}
                </Text>
                <Text className="text-sm font-sans text-foreground mt-1 mb-2">
                  {t('batches.selectTheFeedstocksYouWillPutIntoThe')}
                </Text>
                <Text className="text-xs font-medium text-muted-foreground mb-6">
                  {t('batches.totalKgMinKg', { weight: totalWeightKg, maxKg: MAX_BATCH_WEIGHT_KG, minKg: MIN_BATCH_WEIGHT_KG })}
                </Text>

                {isFeedstocksLoading ? (
                  <ActivityIndicator color={palette.accent} className="my-8" />
                ) : isFeedstocksError ? (
                  <View className="items-center py-8">
                    <Text className="text-sm font-sans text-foreground text-center">
                      {t('batches.feedstocksCouldNotBeLoaded')}
                    </Text>
                    <TouchableOpacity onPress={() => refetchFeedstocks()} className="min-h-12 justify-center px-4">
                      <Text className="text-sm font-bold text-brand-accent">{t('common.tryAgain')}</Text>
                    </TouchableOpacity>
                  </View>
                ) : feedstocks.length === 0 ? (
                  <Text className="text-sm font-sans text-foreground">
                    {t('batches.noFeedstocksAvailableYet')}
                  </Text>
                ) : (
                  <View className="flex-row flex-wrap">
                    {feedstocks.map((feedstock) => {
                      const image = getFeedstockImage(feedstock.name);
                      return (
                        <View
                          key={feedstock.id}
                          style={{ width: `${100 / columns}%` }}
                          className="items-center px-1 mb-8"
                        >
                          <View className="h-19 w-19 items-center justify-center">
                            {image ? (
                              <Image source={image} style={{ width: 72, height: 72 }} contentFit="contain" accessible={false} />
                            ) : (
                              <Sprout size={32} color={palette.accent} />
                            )}
                          </View>
                          <Text className="text-xs font-sans text-foreground text-center mt-2 mb-3 min-h-9">
                            {display(feedstock.name)}
                          </Text>
                          <View className="w-full max-w-27.5 min-h-12 flex-row items-center rounded-xl border border-border px-3">
                            <TextInput
                              accessibilityLabel={t('batches.weightInKilograms', { feedstock: display(feedstock.name) })}
                              keyboardType="decimal-pad"
                              value={selectedFeedstocks[feedstock.id] ?? ''}
                              onChangeText={(text) => handleWeightChange(feedstock.id, text)}
                              className="flex-1 min-h-12 p-0 text-sm font-sans text-foreground"
                              placeholder="0"
                              placeholderTextColor={palette.placeholder}
                            />
                            <Text className="text-sm font-sans text-muted-foreground ml-1">kg</Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}
              </ScrollView>

              {/* Pinned Bottom Capacity Error & Next Button */}
              <View
                className="absolute left-0 right-0 bg-background pt-2"
                style={{ bottom: insets.bottom + 12 }}
              >
                {weightError && (
                  <Text className="text-sm font-sans text-error-text mb-2 text-center">
                    {weightError}
                  </Text>
                )}
                <TouchableOpacity
                  activeOpacity={0.8}
                  disabled={!isStep3Valid}
                  onPress={handleStep3Next}
                  className={`h-11.25 rounded-full items-center justify-center ${
                    isStep3Valid ? 'bg-primary' : 'bg-secondary'
                  }`}
                >
                  <Text
                    className={`text-sm font-bold ${
                      isStep3Valid ? 'text-[#FAF9EE]' : 'text-muted-foreground'
                    }`}
                  >
                    {t('common.next')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* STEP 4: Transfer Feedstocks to Machine */}
          {step === 4 && (
            <View className="flex-1 justify-between" style={{ paddingBottom: stackScrollPadding }}>
              <View>
                <Text className="text-xl font-bold text-foreground">
                  {t('batches.transferTheFeedstocksToTheMachine')}
                </Text>
                <Text className="text-sm font-sans text-foreground mt-1 mb-8">
                  {t('batches.makeSureToDistributeTheFeedstockEvenlyInside')}
                </Text>
              </View>

              <View className="h-65 w-full items-center justify-center my-auto">
                <LottieView
                  source={require('@/assets/icons/mascot/onboarding/sagana_puzzled_mascot_machine.lottie')}
                  autoPlay
                  loop
                  cacheComposition
                  renderMode="HARDWARE"
                  hardwareAccelerationAndroid
                  style={{ width: '100%', height: '100%' }}
                />
              </View>

              {/* Mutation Dispatch Button */}
              <TouchableOpacity
                activeOpacity={0.8}
                disabled={createBatchMutation.isPending}
                onPress={handleStep4Submit}
                className="h-11.25 rounded-full bg-primary items-center justify-center"
              >
                {createBatchMutation.isPending ? (
                  <ActivityIndicator color="#FAF9EE" />
                ) : (
                  <Text className="text-sm font-bold text-[#FAF9EE]">
                    {t('batches.iHaveTransferredTheFeedstocks')}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          )}
          </StepTransition>

          {/* Machine Selection Bottom Sheet Modal */}
          <BottomSheetModal
            ref={machineModalRef}
            snapPoints={machineModalSnapPoints}
            enablePanDownToClose
            backdropComponent={renderBackdrop}
            backgroundStyle={{
              backgroundColor: palette.sheet,
              borderTopLeftRadius: 32,
              borderTopRightRadius: 32,
            }}
            handleIndicatorStyle={{
              backgroundColor: palette.border,
              width: 40,
              height: 4,
            }}
          >
            <BottomSheetView
              className="px-6 pt-2"
              style={{ paddingBottom: Math.max(insets.bottom, 20) }}
            >
              {isMachinesLoading || batches.isPending ? (
                <ActivityIndicator color={palette.accent} className="my-6" />
              ) : sortedMachines.length === 0 ? (
                <Text className="text-sm font-sans text-foreground py-4">
                  {t('batches.noMachinesAvailableYet')}
                </Text>
              ) : (
                sortedMachines.map((m) => {
                  const isAvailable = !batches.isError && m.status !== 'offline' && !batches.data?.some((batch) => batch.machineId === m.id && batch.status === 'active');

                  return (
                    <TouchableOpacity
                      key={m.id}
                      disabled={!isAvailable}
                      onPress={() => {
                        setSelectedMachineId(m.id);
                        setMachineError(null);
                        machineModalRef.current?.dismiss();
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      }}
                      activeOpacity={0.7}
                      className={`min-h-15 py-2 rounded-2xl border border-border px-4 flex-row items-center justify-between mb-3 bg-card ${
                        !isAvailable ? 'opacity-70' : ''
                      }`}
                    >
                      <Text
                        className={`text-sm font-bold ${
                          isAvailable ? 'text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        {m.name}
                      </Text>
                      <Text
                        className={`text-sm font-medium ${
                          isAvailable ? 'text-brand-accent' : 'text-error-text'
                        }`}
                      >
                        {isAvailable ? t('batches.available') : t('dashboard.unavailable')}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </BottomSheetView>
          </BottomSheetModal>
        </View>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}
