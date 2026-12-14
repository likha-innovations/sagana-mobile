import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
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
      return `Maximum capacity reached (${MAX_BATCH_WEIGHT_KG} kg max total feedstock weight).`;
    }
    if (totalWeightKg > 0 && totalWeightKg < MIN_BATCH_WEIGHT_KG) {
      return `Minimum total feedstock weight is ${MIN_BATCH_WEIGHT_KG} kg.`;
    }
    return null;
  }, [totalWeightKg]);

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
        title: 'Batch Creation Failed',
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
        title="Batch has been started!"
        description="Your compost batch has been initialized. You can now monitor aeration, moisture, and temperature progress through the dashboard."
        buttonText="Done"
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
      <View className="flex-1 px-6" style={{ paddingTop: headerPaddingTop }}>
          {/* Header & Progress Indicator (Steps 1-4) */}
          {step < 5 && (
            <View className="flex-row items-center justify-between mb-8 relative h-10">
              <TouchableOpacity
                onPress={handleBack}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                className="z-10"
              >
                <ChevronLeft size={24} color="#414141" />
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
                  Select available machine
                </Text>
                <Text className="text-sm font-sans text-foreground mt-1 mb-8">
                  Select a machine where you want to start your compost batch.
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
                    {selectedMachine ? selectedMachine.name : 'Machine'}
                  </Text>
                  <ChevronDown
                    size={20}
                    color={machineError ? '#E84C4C' : '#AFAEA7'}
                  />
                </TouchableOpacity>

                {/* Inline Error Helper */}
                {machineError && (
                  <Text className="text-sm font-sans text-destructive mt-1">
                    {machineError}
                  </Text>
                )}
              </View>

              {/* Next Button */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleStep1Next}
                className="h-11.25 rounded-full bg-primary items-center justify-center"
              >
                <Text className="text-sm font-bold text-[#FAF9EE]">Next</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* STEP 2: Machine Turned On Check */}
          {step === 2 && (
            <View className="flex-1 justify-between" style={{ paddingBottom: stackScrollPadding }}>
              <View>
                <Text className="text-xl font-bold text-foreground">
                  Make sure your machine is on
                </Text>
                <Text className="text-sm font-sans text-foreground mt-1 mb-8">
                  Before you create a compost batch, make sure that your machine is on.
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
                  My machine is now turned on
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* STEP 3: Feedstocks Checklist & Weight Inputs */}
          {step === 3 && (
            <View className="flex-1">
              <ScrollView
                className="flex-1"
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                contentContainerStyle={{ paddingBottom: 24 }}
              >
                <Text className="text-xl font-bold text-foreground">
                  What are your feedstocks?
                </Text>
                <Text className="text-sm font-sans text-foreground mt-1 mb-2">
                  Select the feedstocks you will put into the machine and their weight.
                </Text>
                <Text className="text-xs font-medium text-muted-foreground mb-6">
                  Total: {totalWeightKg} / {MAX_BATCH_WEIGHT_KG} kg (min {MIN_BATCH_WEIGHT_KG} kg)
                </Text>

                {isFeedstocksLoading ? (
                  <ActivityIndicator color="#718619" className="my-8" />
                ) : isFeedstocksError ? (
                  <View className="items-center py-8">
                    <Text className="text-sm font-sans text-foreground text-center">
                      Feedstocks could not be loaded.
                    </Text>
                    <TouchableOpacity onPress={() => refetchFeedstocks()} className="min-h-12 justify-center px-4">
                      <Text className="text-sm font-bold text-primary">Try again</Text>
                    </TouchableOpacity>
                  </View>
                ) : feedstocks.length === 0 ? (
                  <Text className="text-sm font-sans text-foreground">
                    No feedstocks available yet.
                  </Text>
                ) : (
                  <View className="flex-row flex-wrap">
                    {feedstocks.map((feedstock) => {
                      const image = getFeedstockImage(feedstock.name);
                      return (
                        <View
                          key={feedstock.id}
                          style={{ width: `${100 / columns}%` }}
                          className="items-center px-1.5 mb-5"
                        >
                          <View className="w-full items-center rounded-2xl border border-border bg-card px-2 py-3">
                            <View className="h-14 w-14 items-center justify-center">
                              {image ? (
                                <Image source={image} style={{ width: 52, height: 52 }} contentFit="contain" accessible={false} />
                              ) : (
                                <Sprout size={30} color="#718619" />
                              )}
                            </View>
                            <Text
                              numberOfLines={2}
                              className="text-xs font-sans text-foreground text-center mt-1.5 mb-2.5 min-h-8"
                            >
                              {feedstock.name}
                            </Text>
                            <View className="w-full min-h-11 flex-row items-center rounded-xl border border-border bg-background px-2.5">
                              <TextInput
                                accessibilityLabel={`${feedstock.name} weight in kilograms`}
                                keyboardType="decimal-pad"
                                value={selectedFeedstocks[feedstock.id] ?? ''}
                                onChangeText={(text) => handleWeightChange(feedstock.id, text)}
                                className="flex-1 min-h-11 p-0 text-sm font-sans text-foreground"
                                placeholder="0"
                                placeholderTextColor="#898981"
                              />
                              <Text className="text-xs font-sans text-muted-foreground ml-1">kg</Text>
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}
              </ScrollView>

              {/* Bottom Capacity Error & Next Button in normal flex flow so it never overlaps inputs */}
              <View
                className="bg-background pt-3 border-t border-border"
                style={{ paddingBottom: Math.max(insets.bottom, 12) }}
              >
                {weightError && (
                  <Text className="text-sm font-sans text-destructive mb-2 text-center">
                    {weightError}
                  </Text>
                )}
                <TouchableOpacity
                  activeOpacity={0.8}
                  disabled={!isStep3Valid}
                  onPress={handleStep3Next}
                  className={`h-12 rounded-full items-center justify-center ${
                    isStep3Valid ? 'bg-primary' : 'bg-secondary'
                  }`}
                >
                  <Text
                    className={`text-sm font-bold ${
                      isStep3Valid ? 'text-[#FAF9EE]' : 'text-muted-foreground'
                    }`}
                  >
                    Next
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
                  Transfer the feedstocks to the machine
                </Text>
                <Text className="text-sm font-sans text-foreground mt-1 mb-8">
                  Make sure to distribute the feedstock evenly inside the machine.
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
                    I have transferred the feedstocks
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
              backgroundColor: '#FAF9EE',
              borderTopLeftRadius: 32,
              borderTopRightRadius: 32,
            }}
            handleIndicatorStyle={{
              backgroundColor: '#DCDBD5',
              width: 40,
              height: 4,
            }}
          >
            <BottomSheetView
              className="px-6 pt-2"
              style={{ paddingBottom: Math.max(insets.bottom, 20) }}
            >
              {isMachinesLoading || batches.isPending ? (
                <ActivityIndicator color="#718619" className="my-6" />
              ) : sortedMachines.length === 0 ? (
                <Text className="text-sm font-sans text-foreground py-4">
                  No machines available yet.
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
                      className={`h-15 rounded-2xl border border-border px-4 flex-row items-center justify-between mb-3 bg-card ${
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
                          isAvailable ? 'text-primary' : 'text-destructive'
                        }`}
                      >
                        {isAvailable ? 'Available' : 'Unavailable'}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </BottomSheetView>
          </BottomSheetModal>
        </View>
    </KeyboardAvoidingView>
  );
}
