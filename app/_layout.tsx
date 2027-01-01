import '../global.css';
import { useEffect, useState, type ReactNode } from 'react';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { Stack, useNavigationContainerRef, useRouter, useSegments } from 'expo-router';
import * as Sentry from '@sentry/react-native';
import { LanguageProvider } from '@/i18n/language-provider';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as SplashScreen from 'expo-splash-screen';
import { ClerkProvider } from '@clerk/expo';
import { resourceCache } from '@clerk/expo/resource-cache';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient, onlineManager } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';
import { Platform, View } from 'react-native';
import { OfflineBanner } from '@/components/ui/offline-banner';
import { useNetwork } from '@/hooks/use-network';
import { userApi } from '@/api/user.api';
import { setForbiddenHandler } from '@/api/client';
import { ApiError } from '@/types';
import { signupDestination } from '@/lib/barangay-code';
import { useFonts } from 'expo-font';
import { tokenCache } from '@/lib/token-cache';
import { AuthProvider, useAuthContext } from '@/context/auth-context';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { Toast } from '@/components/ui/toast';
import { createLogger } from '@/lib/logger';
import { LoadingScreen } from '@/components/ui/loading-screen';
import { hasSeenOnboarding, subscribeOnboarding } from '@/lib/onboarding-storage';
import { useDevShortcuts } from '@/dev/dev-shortcuts';
import {
  requestNotificationPermissions,
  setupNotificationListeners,
} from '@/lib/notifications';

const logger = createLogger('RootLayout');
const authGateLogger = createLogger('AuthGate');
const navLogger = createLogger('Navigation');

SplashScreen.preventAutoHideAsync();

const navigationIntegration = Sentry.reactNavigationIntegration({
  enableTimeToInitialDisplay: true,
});

Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  tracesSampleRate: __DEV__ ? 1.0 : 0.2,
  integrations: [navigationIntegration],
  enabled: !__DEV__,
});

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

if (!publishableKey) {
  logger.error(
    'Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in environment variables.'
  );
}

function AuthProtectedNavigation() {
  const { isSignedIn, isLoaded, user, signupBarangay, signOut } = useAuthContext();
  const segments = useSegments();
  const router = useRouter();
  useDevShortcuts();
  const queryClient = useQueryClient();
  const { isOffline } = useNetwork();
  const [retrying, setRetrying] = useState(false);
  const [onboardingStatus, setOnboardingStatus] = useState<{ checked: boolean; seen: boolean }>({
    checked: false,
    seen: false,
  });

  useEffect(() => {
    let isMounted = true;
    hasSeenOnboarding()
      .then((seen) => {
        if (isMounted) {
          setOnboardingStatus({ checked: true, seen });
        }
      })
      .catch((error) => {
        authGateLogger.warn('Failed to read onboarding state from storage:', error);
      });
    const unsubscribe = subscribeOnboarding((seen) => {
      if (isMounted) {
        setOnboardingStatus({ checked: true, seen });
      }
    });
    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const profile = useQuery({
    queryKey: ['signup-profile', user?.id],
    queryFn: userApi.getProfile,
    enabled: !!isSignedIn && !!user?.id,
    retry: (failureCount, error) => {
      if (
        error instanceof ApiError &&
        (error.statusCode === 401 || error.statusCode === 404)
      ) {
        return false;
      }
      return failureCount < 1;
    },
    refetchInterval: 60000,
  });

  const isAuthOrDeletedError =
    profile.error instanceof ApiError &&
    (profile.error.statusCode === 401 || profile.error.statusCode === 404);

  useEffect(() => {
    if (isSignedIn && isAuthOrDeletedError) {
      authGateLogger.warn(
        `Profile lookup returned ${profile.error instanceof ApiError ? profile.error.statusCode : 'auth error'}; signing out deleted/revoked session.`,
      );
      void signOut();
    }
  }, [isSignedIn, isAuthOrDeletedError, profile.error, signOut]);

  useEffect(() => {
    setForbiddenHandler(() => {
      void queryClient.invalidateQueries({ queryKey: ['signup-profile', user?.id] });
    });
    return () => setForbiddenHandler(null);
  }, [queryClient, user?.id]);

  useEffect(() => {
    if (isSignedIn) {
      void requestNotificationPermissions();
      return setupNotificationListeners();
    }
  }, [isSignedIn]);

  useEffect(() => {
    if (segments.length > 0) {
      navLogger.screen(segments.join('/'));
    }
  }, [segments]);

  useEffect(() => {
    if (!isLoaded || (!isSignedIn && !onboardingStatus.checked)) return;
    
    // Clerk updates `isSignedIn` immediately, but `user` (clerkUser) might take a tick to fetch.
    // Wait until the user object is fully loaded before making routing decisions.
    if (isSignedIn && (!user || profile.isPending || profile.isError)) return;

    const inAuthGroup = segments[0] === '(auth)';
    const isSuspended = profile.data?.status === 'suspended';

    authGateLogger.info(
      `AuthGate evaluation: dbStatus=${profile.data?.status}, isSuspended=${isSuspended}`
    );

    const destination = signupDestination(
      Boolean(profile.data?.barangayId),
      Boolean(user?.birthday),
      Boolean(signupBarangay),
      isSuspended,
    );

    if (!isSignedIn) {
      queryClient.removeQueries({ queryKey: ['signup-profile'] });
      const currentAuthScreen = segments.at(1) as string | undefined;

      if (!onboardingStatus.seen) {
        if (currentAuthScreen !== 'splash' && currentAuthScreen !== 'onboarding') {
          authGateLogger.info('Unseen onboarding redirected to splash');
          queryClient.clear();
          router.replace('/(auth)/splash');
        }
      } else {
        if (
          !inAuthGroup ||
          currentAuthScreen === 'splash' ||
          currentAuthScreen === 'onboarding' ||
          currentAuthScreen === 'suspended'
        ) {
          authGateLogger.info('Returning unauthenticated user redirected to sign-in');
          queryClient.clear();
          router.replace('/(auth)/sign-in');
        }
      }
    } else if (isSignedIn && destination === 'suspended') {
      if (!inAuthGroup || segments.at(1) !== 'suspended') {
        authGateLogger.warn('Suspended operator redirected to suspended screen');
        router.replace('/(auth)/suspended');
      }
    } else if (isSignedIn && destination === 'code') {
      if (!inAuthGroup || segments.at(1) !== 'barangay-code') router.replace('/(auth)/barangay-code');
    } else if (isSignedIn && destination === 'app') {
      const isAlreadyOnSignUp = segments[0] === '(auth)' && segments.at(1) === 'sign-up';
      if (inAuthGroup && !isAlreadyOnSignUp) {
        authGateLogger.info('Authenticated user with complete profile redirected to app tabs');
        router.replace('/(app)/(tabs)');
      }
    } else if (isSignedIn && destination === 'signup') {
      const isAlreadyOnSignUp = segments[0] === '(auth)' && segments.at(1) === 'sign-up';
      if (!isAlreadyOnSignUp) {
        authGateLogger.info('Authenticated user without complete profile redirected to sign-up to complete onboarding');
        router.replace('/(auth)/sign-up');
      }
    }
  }, [isSignedIn, isLoaded, user, segments, router, queryClient, profile.data, profile.isPending, profile.isError, signupBarangay, onboardingStatus]);

  const isSuspended = profile.data?.status === 'suspended';
  const isDisconnected =
    isOffline ||
    (isSignedIn &&
      !isAuthOrDeletedError &&
      (profile.isPaused || profile.isError));
  const handleRetry = async () => {
    if (retrying) return;
    setRetrying(true);
    try {
      const state = await NetInfo.fetch();
      const isOnline =
        state.isConnected === true && state.isInternetReachable !== false;
      onlineManager.setOnline(isOnline);
      if (isOnline) {
        await queryClient.refetchQueries({ type: 'active' });
      }
    } finally {
      setRetrying(false);
    }
  };
  const showLoading =
    isSignedIn &&
    !isDisconnected &&
    (!user ||
      profile.isPending ||
      (!isSuspended && !profile.data?.barangayId) ||
      (isSuspended && segments.at(1) !== 'suspended')) &&
    (segments[0] !== '(auth)' || (isSuspended && segments.at(1) !== 'suspended'));

  return (
    <View className="flex-1">
      {isDisconnected && (
        <OfflineBanner
          onRetry={() => void handleRetry()}
          retrying={retrying}
        />
      )}
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(app)" options={{ headerShown: false }} />
        <Stack.Screen name="+not-found" options={{ title: 'Oops!' }} />
      </Stack>
      {showLoading && (
        <View className="absolute inset-0 bg-background">
          <LoadingScreen />
        </View>
      )}
    </View>
  );
}

function ThemedRoot({ children }: { children: ReactNode }) {
  const palette = useThemeColors();
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: palette.canvas }}>
      {children}
    </GestureHandlerRootView>
  );
}

function RootLayout() {
  const navigationRef = useNavigationContainerRef();

  useEffect(() => {
    if (navigationRef) {
      navigationIntegration.registerNavigationContainer(navigationRef);
    }
  }, [navigationRef]);

  useEffect(() => {
    return onlineManager.setEventListener((setOnline) => {
      return NetInfo.addEventListener((state) => {
        setOnline(!!state.isConnected && !!state.isInternetReachable);
      });
    });
  }, []);

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 5, // 5 mins
            retry: 2,
          },
        },
      })
  );

  const [fontsLoaded, fontError] = useFonts({
    'SpotifyMix-Regular': require('../assets/fonts/SpotifyMix-Regular.ttf'),
    'SpotifyMix-Medium': require('../assets/fonts/SpotifyMix-Medium.ttf'),
    'SpotifyMix-Bold': require('../assets/fonts/SpotifyMix-Bold.ttf'),
    'SpotifyMix-Extrabold': require('../assets/fonts/SpotifyMix-Extrabold.ttf'),
    'SpotifyMix-Black': require('../assets/fonts/SpotifyMix-Black.ttf'),
    'SpotifyMix-Light': require('../assets/fonts/SpotifyMix-Light.ttf'),
    'SpotifyMix-Thin': require('../assets/fonts/SpotifyMix-Thin.ttf'),
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
      logger.bootstrap('Sagana Mobile UI initialized');
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <ThemedRoot>
      <ClerkProvider
        publishableKey={publishableKey ?? ''}
        tokenCache={tokenCache}
        __experimental_resourceCache={Platform.OS === 'web' ? undefined : resourceCache}
      >
        <AuthProvider>
          <QueryClientProvider client={queryClient}>
            <LanguageProvider>
            <BottomSheetModalProvider>
              <StatusBar style="dark" />
              <AuthProtectedNavigation />
              <Toast />
            </BottomSheetModalProvider>
            </LanguageProvider>
          </QueryClientProvider>
        </AuthProvider>
      </ClerkProvider>
    </ThemedRoot>
  );
}

export default Sentry.wrap(RootLayout);
