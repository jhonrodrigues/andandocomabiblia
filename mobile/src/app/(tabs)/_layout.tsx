import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import { colors } from "@/lib/theme";

const icon = (name: "home" | "calendar" | "person") =>
  function TabIcon({ color, size }: { color: unknown; size: number }) { return <Ionicons name={name} color={color as string} size={size} />; };

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ sceneStyle: { backgroundColor: colors.paper }, headerStyle: { backgroundColor: colors.paper }, headerTintColor: colors.navy, headerShadowVisible: false, tabBarActiveTintColor: colors.navy, tabBarInactiveTintColor: colors.slate, tabBarStyle: { backgroundColor: colors.cream } }}>
      <Tabs.Screen name="index" options={{ title: "Início", tabBarIcon: icon("home") }} />
      <Tabs.Screen name="plano" options={{ title: "Plano", tabBarIcon: icon("calendar") }} />
      <Tabs.Screen name="perfil" options={{ title: "Perfil", tabBarIcon: icon("person") }} />
    </Tabs>
  );
}
