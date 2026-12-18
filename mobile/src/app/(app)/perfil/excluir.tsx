import { useState } from "react";
import { View } from "react-native";
import { Screen } from "@/components/Screen";
import { Btn, FormError, Input, PageHead, Panel, T } from "@/components/ui";
import { useAction } from "@/lib/api";
import { useSession } from "@/lib/session";

export default function DeleteAccount() {
  const { deleteAccount } = useSession();
  const [confirm, setConfirm] = useState("");
  const { busy, error, run } = useAction();
  return (
    <Screen>
      <PageHead title="Excluir conta" back="/perfil" />
      <Panel>
        <T h size={19}>O que é apagado</T>
        <T style={{ marginTop: 7 }}>Sua conta no app, leituras, destaques, versículos salvos, notas, conquistas, presenças e avaliações da EBD, curtidas, comentários e lembretes. A exclusão é imediata e não pode ser desfeita.</T>
        <T h size={19} style={{ marginTop: 22 }}>O que continua</T>
        <T style={{ marginTop: 7 }}>Seu cadastro de membro da igreja (carteirinha) não é apagado. Para excluí-lo, fale com a equipe da igreja. Se você entrar de novo no app com esse cadastro, uma conta nova e vazia será criada.</T>
      </Panel>
      <Panel style={{ marginTop: 19 }}>
        <Input label="Para confirmar, digite EXCLUIR" value={confirm} onChangeText={setConfirm} autoCapitalize="characters" autoCorrect={false} autoComplete="off" />
        <FormError>{error}</FormError>
        <View style={{ marginTop: 13 }}><Btn disabled={busy || confirm.trim().toUpperCase() !== "EXCLUIR"} onPress={() => void run(deleteAccount)}>{busy ? "Excluindo…" : "Excluir minha conta"}</Btn></View>
      </Panel>
    </Screen>
  );
}
