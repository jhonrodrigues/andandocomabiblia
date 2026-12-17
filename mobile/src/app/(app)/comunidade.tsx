import { Linking, View } from "react-native";
import { ApiScreen } from "@/components/Screen";
import { useToast } from "@/components/toast";
import { Btn, PageHead, Panel, Subtle, T } from "@/components/ui";
import { useApi } from "@/lib/api";

export default function Community() {
  const toast = useToast();
  return (
    <ApiScreen source={useApi<{ title: string; description: string; url: string }>("/api/community")}>
      {(c) => (
        <>
          <PageHead title="Comunidade" detail="Caminhe com a Lagoinha Alphaville." />
          <Panel>
            <T h size={25} style={{ marginBottom: 12 }}>{c.title}</T>
            <T>{c.description}</T>
            {c.url ? <View style={{ marginTop: 19 }}><Btn iconRight="arrow" onPress={() => void Linking.openURL(c.url).catch(() => toast("Não foi possível abrir o convite."))}>Entrar na comunidade</Btn></View> : <Subtle style={{ marginTop: 13 }}>O convite oficial será disponibilizado pela igreja.</Subtle>}
          </Panel>
          <Panel style={{ marginTop: 19 }}>
            <T h size={25} style={{ marginBottom: 12 }}>Momentos da campanha</T>
            <T weight="700">Leitura de 60 horas</T><T>Um encontro dedicado à leitura da Palavra.</T>
            <T weight="700" style={{ marginTop: 13 }}>Bíblia manuscrita</T><T>Uma experiência de escrita e leitura das Escrituras.</T>
          </Panel>
        </>
      )}
    </ApiScreen>
  );
}
