import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SessionProvider, useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

void SplashScreen.preventAutoHideAsync();

function Navigator() {
  const { status } = useSession();
  useEffect(() => { if (status !== "loading") SplashScreen.hide(); }, [status]);
  if (status === "loading") return null;
  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: colors.paper }, headerStyle: { backgroundColor: colors.paper }, headerTintColor: colors.navy, headerShadowVisible: false, headerBackTitle: "Voltar" }}>
      <Stack.Protected guard={status === "in"}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: "Início" }} />
        <Stack.Screen name="dia/[date]" options={{ title: "Leitura" }} />
        <Stack.Screen name="ler" options={{ title: "Bíblia" }} />
      </Stack.Protected>
      <Stack.Protected guard={status === "out"}>
        <Stack.Screen name="entrar" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return <SessionProvider><StatusBar style="dark" /><Navigator /></SessionProvider>;
}
