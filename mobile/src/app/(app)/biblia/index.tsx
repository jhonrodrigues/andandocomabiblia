import { View } from "react-native";
import { Screen } from "@/components/Screen";
import { BoxIcon, Btn, PageHead, Pending, Row, Stack, T } from "@/components/ui";
import { useApi } from "@/lib/api";
import { readerHref, type Position } from "@/lib/reading";
import { colors } from "@/lib/theme";

export default function BibleHome() {
  const { data, error, reload } = useApi<{ position: Position | null }>("/api/reader/position");
  if (!data) return <Screen refresh={reload}><Pending error={error} retry={() => void reload()} /></Screen>;

  const { position } = data;
  const resume = readerHref(position ? { ...position, edition: position.editionCode, free: true } : { bookId: 1, chapter: 1, free: true });
  return (
    <Screen refresh={reload}>
      <PageHead title="Bíblia" detail="Leia no seu ritmo, do capítulo que quiser." back={null} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 13, padding: 17, borderRadius: 20, backgroundColor: colors.navy }}>
        <BoxIcon name="book" />
        <View style={{ flex: 1, minWidth: 190 }}>
          <T h size={23} color={colors.cream}>{position ? "Continue de onde parou" : "Comece sua leitura"}</T>
          <T size={14} color="#e1e8ea" style={{ marginTop: 7 }}>{position ? `Você parou em ${position.reference}${position.editionCode ? ` · ${position.editionCode}` : ""}` : "Comece por Gênesis 1 ou escolha um livro abaixo."}</T>
        </View>
        <Btn icon="book" href={resume}>{position ? "Continuar leitura" : "Começar leitura"}</Btn>
      </View>
      <Stack style={{ marginTop: 19 }}>
        <Row icon="book" chevron href="/biblia/explorar" title="Explorar a Bíblia" detail="Escolha edição, livro e capítulo" />
        <Row icon="save" chevron href="/biblia/salvos" title="Versículos salvos" detail="Reveja seus versículos e notas" />
        <Row icon="book" chevron href="/momento" title="Meu Momento" detail="Seu espaço pessoal de reflexão" />
      </Stack>
    </Screen>
  );
}
