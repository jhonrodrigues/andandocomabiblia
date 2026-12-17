import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { FunnelDisplay_400Regular, FunnelDisplay_600SemiBold, FunnelDisplay_700Bold } from "@expo-google-fonts/funnel-display";
import { ToastProvider } from "@/components/toast";
import { SessionProvider, useSession } from "@/lib/session";

void SplashScreen.preventAutoHideAsync();

function Navigator() {
  const { status } = useSession();
  const [loaded, failed] = useFonts({ FunnelDisplay_400Regular, FunnelDisplay_600SemiBold, FunnelDisplay_700Bold });
  // Se a fonte falhar, o app abre com a do sistema em vez de ficar preso na abertura.
  const ready = status !== "loading" && (loaded || !!failed);
  useEffect(() => { if (ready) SplashScreen.hide(); }, [ready]);
  if (!ready) return null;
  return (
    <Stack screenOptions={{ headerShown: false, animation: "none" }}>
      <Stack.Protected guard={status === "in"}><Stack.Screen name="(app)" /></Stack.Protected>
      <Stack.Protected guard={status === "out"}><Stack.Screen name="(public)" /></Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return <SessionProvider><ToastProvider><StatusBar style="dark" /><Navigator /></ToastProvider></SessionProvider>;
}
