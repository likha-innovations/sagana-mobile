import { View } from 'react-native';
import { Stack, Redirect } from 'expo-router';
import { useAuthContext } from '@/context/auth-context';
import { useSocket } from '@/hooks/use-socket';
import { LoadingScreen } from '@/components/ui/loading-screen';
import { ManualOverrideFloatingPanels } from '@/components/devices/manual-override-floating-panels';

export default function AppLayout() {
  const { isSignedIn, isLoaded, user } = useAuthContext();
  useSocket();

  if (!isLoaded) return <LoadingScreen />;

  if (!isSignedIn || !user?.birthday) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  return (
    <View className="flex-1">
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        <Stack.Screen
          name="(tabs)"
          options={{ headerShown: false, animationTypeForReplace: 'pop' }}
        />
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
        <Stack.Screen name="change-password" options={{ headerShown: false }} />
        <Stack.Screen name="batch/new" options={{ headerShown: false }} />
        <Stack.Screen name="machines/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="machines/[id]/settings" options={{ headerShown: false }} />
        <Stack.Screen name="machines/[id]/aeration-settings" options={{ headerShown: false }} />
        <Stack.Screen name="machines/[id]/moisture-settings" options={{ headerShown: false }} />
        <Stack.Screen name="machines/manual-overrides" options={{ headerShown: false }} />
        <Stack.Screen name="machines/[id]/automation-logs" options={{ headerShown: false }} />
        <Stack.Screen name="machines/[id]/sensors-history" options={{ headerShown: false }} />
        <Stack.Screen name="machines/[id]/collect" options={{ headerShown: false }} />
        <Stack.Screen name="history/[batchId]" options={{ headerShown: false }} />
        <Stack.Screen name="history/[batchId]/automation-logs" options={{ headerShown: false }} />
        <Stack.Screen name="history/[batchId]/sensors-history" options={{ headerShown: false }} />
      </Stack>
      <ManualOverrideFloatingPanels />
    </View>
  );
}
