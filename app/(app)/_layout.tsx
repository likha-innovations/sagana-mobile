import { useEffect } from "react";
import { Uniwind } from "uniwind";
import { StatusBar } from "expo-status-bar";
import { Stack, Redirect } from "expo-router";
import { useAuthContext } from "@/context/auth-context";
import { useSocket } from "@/hooks/use-socket";
import { useUserSettings } from "@/hooks/use-user-settings";
import { LoadingScreen } from "@/components/ui/loading-screen";

export default function AppLayout() {
  const { isSignedIn, isLoaded, user } = useAuthContext();
  const theme = useUserSettings().data?.theme ?? "light";
  useEffect(() => {
    Uniwind.setTheme(theme);
  }, [theme]);
  useEffect(() => () => Uniwind.setTheme("light"), []);
  useSocket();

  if (!isLoaded) return <LoadingScreen />;

  if (!isSignedIn || !user?.birthday) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  return (
    <>
      <StatusBar style={theme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{ headerShown: false, animation: "slide_from_right" }}
      >
        <Stack.Screen
          name="(tabs)"
          options={{ headerShown: false, animationTypeForReplace: "pop" }}
        />
        <Stack.Screen name="settings" />
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
        <Stack.Screen name="change-password" options={{ headerShown: false }} />
        <Stack.Screen name="batch/new" options={{ headerShown: false }} />
        <Stack.Screen name="machines/[id]" options={{ headerShown: false }} />
        <Stack.Screen
          name="machines/[id]/settings"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="machines/[id]/aeration-settings"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="machines/[id]/automation-logs"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="machines/[id]/sensors-history"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="machines/[id]/collect"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="history/[batchId]"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="history/[batchId]/automation-logs"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="history/[batchId]/sensors-history"
          options={{ headerShown: false }}
        />
      </Stack>
    </>
  );
}
