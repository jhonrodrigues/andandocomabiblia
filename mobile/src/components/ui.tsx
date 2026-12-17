import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "@/lib/theme";

export function Button({ title, onPress, disabled, secondary }: { title: string; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, secondary && styles.secondary, (pressed || disabled) && { opacity: 0.6 }]}>
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
}

export function Card({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return <View style={[styles.card, dark && { backgroundColor: colors.navy }]}>{children}</View>;
}

export function ErrorNote({ message }: { message: string }) {
  return <Text accessibilityRole="alert" style={styles.error}>{message}</Text>;
}

/** Primeira carga: indicador ou erro com nova tentativa. */
export function Pending({ error, retry }: { error: string | null; retry: () => void }) {
  return (
    <View style={styles.pending}>
      {error ? <><ErrorNote message={error} /><Button title="Tentar novamente" onPress={retry} /></> : <ActivityIndicator color={colors.orange} size="large" accessibilityLabel="Carregando" />}
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { padding: 20, gap: 16 },
  title: { fontSize: 28, fontWeight: "700", color: colors.navy },
  heading: { fontSize: 20, fontWeight: "700", color: colors.navy },
  body: { fontSize: 16, lineHeight: 23, color: colors.slate },
  onDark: { color: colors.cream },
  card: { backgroundColor: colors.cream, borderRadius: 20, padding: 20, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  input: { minHeight: 50, borderWidth: 1, borderColor: colors.slate, borderRadius: 14, paddingHorizontal: 14, fontSize: 16, color: colors.navy, backgroundColor: colors.cream },
  button: { minHeight: 50, borderRadius: 99, paddingHorizontal: 22, paddingVertical: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.orange },
  secondary: { backgroundColor: colors.peach },
  buttonText: { fontSize: 16, fontWeight: "700", color: colors.navy },
  error: { fontSize: 16, color: "#9c1c1c" },
  pending: { flex: 1, justifyContent: "center", padding: 24, gap: 16 },
});
