import { Stack } from "expo-router";
import { colors } from "@/lib/theme";

export const unstable_settings = { initialRouteName: "boas-vindas" };

export default function PublicLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}><Stack.Screen name="boas-vindas" /></Stack>;
}
