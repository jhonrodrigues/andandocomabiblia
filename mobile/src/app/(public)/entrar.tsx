import { useState } from "react";
import { Linking, View } from "react-native";
import { PublicScreen } from "@/components/Screen";
import { Btn, FormError, go, Input, PageHead, Panel, Subtle } from "@/components/ui";
import { API_URL, useAction } from "@/lib/api";
import { useSession } from "@/lib/session";

export default function SignIn() {
  const { signIn } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, run } = useAction();
  const submit = () => run(async () => {
    if (!email.trim() || !password) throw new Error("Preencha o e-mail e a senha.");
    await signIn(email.trim(), password);
  });

  return (
    <PublicScreen>
      <PageHead title="Entrar" detail="Use o e-mail e a senha do cadastro que você usa para acessar sua carteirinha de membro." back="/boas-vindas" />
      <Panel>
        <Input label="E-mail" value={email} onChangeText={setEmail} maxLength={160} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="username" />
        <Input label="Senha" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={() => void submit()} />
        <FormError>{error}</FormError>
        <View style={{ marginTop: 13 }}><Btn disabled={busy} onPress={() => void submit()}>{busy ? "Aguarde…" : "Entrar"}</Btn></View>
      </Panel>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 18, marginTop: 19 }}>
        <Subtle accessibilityRole="link" onPress={() => go("/cadastro")} style={{ textDecorationLine: "underline" }}>Ainda não tenho cadastro</Subtle>
        <Subtle accessibilityRole="link" onPress={() => go("/esqueci-senha")} style={{ textDecorationLine: "underline" }}>Esqueci minha senha</Subtle>
        <Subtle accessibilityRole="link" onPress={() => void Linking.openURL(`${API_URL}/privacidade`)} style={{ textDecorationLine: "underline" }}>Privacidade</Subtle>
      </View>
    </PublicScreen>
  );
}
