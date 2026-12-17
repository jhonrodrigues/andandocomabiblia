import { Image } from "react-native";
import { PublicScreen } from "@/components/Screen";
import { Actions, Btn, Label, Panel, T } from "@/components/ui";
import { colors } from "@/lib/theme";

export default function Welcome() {
  return (
    <PublicScreen>
      <Panel dark>
        <Image source={require("../../../assets/simbolo.png")} style={{ width: 92, height: 92, marginBottom: 10 }} resizeMode="contain" />
        <Label color={colors.label}>Andando com a Bíblia 2027</Label>
        <T h size={32} color={colors.cream} style={{ marginTop: 19 }}>Um ano caminhando pela Palavra</T>
        <T color="#eee5dc" style={{ marginTop: 19 }}>Acompanhe a leitura da igreja, assista à reflexão do dia e estude com a gente na EBD.</T>
        <Actions><Btn href="/entrar" icon="arrow">Entrar com cadastro de membro</Btn></Actions>
      </Panel>
    </PublicScreen>
  );
}
