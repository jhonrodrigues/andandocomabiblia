import { router, Stack } from "expo-router";
import { useEffect } from "react";
import { onReminderTap, syncReminders } from "@/lib/reminders";
import { colors } from "@/lib/theme";

export const unstable_settings = { initialRouteName: "index" };

export default function MemberLayout() {
  useEffect(() => {
    void syncReminders();
    return onReminderTap((url) => router.push(url));
  }, []);
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
      {["index", "biblia/index", "plano", "ebd/index", "perfil/index"].map((name) => <Stack.Screen key={name} name={name} options={{ animation: "none" }} />)}
      {/* No leitor, arrastar para o lado troca de capítulo; o gesto de voltar do iPhone sairia da Bíblia. */}
      <Stack.Screen name="biblia/ler/[book]/[chapter]" options={{ gestureEnabled: false }} />
      {["devocional/hoje", "video/index"].map((name) => <Stack.Screen key={name} name={name} options={{ animation: "fade", contentStyle: { backgroundColor: "#05101a" } }} />)}
    </Stack>
  );
}
