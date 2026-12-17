import { useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, ScrollView, Text, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, ErrorNote, styles } from "@/components/ui";
import { API_URL } from "@/lib/api";
import { useSession } from "@/lib/session";

export default function SignIn() {
  const { signIn } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={[styles.screen, { flexGrow: 1, justifyContent: "center" }]} keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" style={styles.title}>Andando com a Bíblia</Text>
          <Text style={styles.body}>Use o e-mail e a senha do cadastro da sua carteirinha de membro.</Text>
          <TextInput accessibilityLabel="E-mail" placeholder="E-mail" value={email} onChangeText={setEmail} style={styles.input} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="username" />
          <TextInput accessibilityLabel="Senha" placeholder="Senha" value={password} onChangeText={setPassword} style={styles.input} secureTextEntry autoCapitalize="none" autoComplete="current-password" textContentType="password" />
          {error ? <ErrorNote message={error} /> : null}
          <Button title={busy ? "Entrando…" : "Entrar"} onPress={submit} disabled={busy || !email.trim() || !password} />
          <Button secondary title="Ainda não tenho cadastro" onPress={() => void Linking.openURL(`${API_URL}/cadastro`)} />
          <Button secondary title="Esqueci minha senha" onPress={() => void Linking.openURL(`${API_URL}/esqueci-senha`)} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
