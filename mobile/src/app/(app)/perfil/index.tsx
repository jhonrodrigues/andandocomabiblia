import { useState } from "react";
import { Linking, View } from "react-native";
import { ApiScreen } from "@/components/Screen";
import { useToast } from "@/components/toast";
import { Actions, Btn, FormError, Input, PageHead, Panel, Row, Stack, Subtle, T } from "@/components/ui";
import { api, API_URL, useAction, useApi } from "@/lib/api";
import { useSession } from "@/lib/session";

function ProfileForm({ name, reload }: { name: string; reload: () => Promise<void> }) {
  const toast = useToast();
  const [value, setValue] = useState(name);
  const { busy, error, run } = useAction();
  const submit = () => run(async () => {
    await api("/api/me", "PATCH", { name: value });
    toast("Perfil atualizado.");
    await reload();
  });
  return (
    <Panel>
      <T h size={21}>Seu nome</T>
      <Input label="Como quer ser chamado?" value={value} onChangeText={setValue} maxLength={30} />
      <FormError>{error}</FormError>
      <View style={{ marginTop: 13 }}><Btn disabled={busy || !value.trim()} onPress={() => void submit()}>Salvar perfil</Btn></View>
    </Panel>
  );
}

export default function Profile() {
  const { signOut } = useSession();
  const source = useApi<{ user: { name: string } }>("/api/me");
  const { busy, error, run } = useAction();
  return (
    <ApiScreen source={source}>
      {({ user }) => (
        <>
          <PageHead title="Meu perfil" detail="Gerencie suas preferências e seu acesso." />
          <ProfileForm name={user.name} reload={source.reload} />
          <Subtle style={{ marginTop: 19 }}>Para alterar a senha do seu cadastro de membro, fale com a equipe da igreja.</Subtle>
          <Stack style={{ marginTop: 19 }}>
            <Row chevron icon="chart" title="Minha jornada" detail="Leitura, presenças e conquistas" href="/jornada" />
            <Row chevron icon="save" title="Versículos salvos" detail="Seus versículos e notas" href="/biblia/salvos" />
            <Row chevron icon="play" title="Vídeos salvos" detail="Vídeos do dia que você guardou" href="/video/salvos" />
            <Row chevron icon="bell" title="Lembrete diário" detail="Escolha seu horário" href="/perfil/lembretes" />
            <Row chevron icon="people" title="Pessoas bloqueadas" detail="Comentários que você não vê" href="/perfil/bloqueados" />
            <Row chevron icon="bell" title="Suporte" detail="Ajuda, contato e regras dos comentários" onPress={() => void Linking.openURL(`${API_URL}/suporte`)} />
            <Row chevron icon="book" title="Política de privacidade" detail="Como cuidamos dos seus dados" onPress={() => void Linking.openURL(`${API_URL}/privacidade`)} />
            <Row chevron icon="user" title="Excluir conta" detail="Apagar sua conta e seus dados" href="/perfil/excluir" />
          </Stack>
          <FormError>{error}</FormError>
          <Actions style={{ marginTop: 19 }}><Btn kind="secondary" disabled={busy} onPress={() => void run(signOut)}>Sair da conta</Btn></Actions>
        </>
      )}
    </ApiScreen>
  );
}
