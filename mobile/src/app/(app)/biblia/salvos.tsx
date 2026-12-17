import { useState } from "react";
import { Alert, View } from "react-native";
import { ApiScreen } from "@/components/Screen";
import { useToast } from "@/components/toast";
import { Actions, Btn, Chip, Empty, FormError, go, Input, PageHead, Panel, Stack, Subtle, T } from "@/components/ui";
import { VerseNote } from "@/components/VerseNote";
import { api, useAction, useApi } from "@/lib/api";
import { readerHref } from "@/lib/reading";
import { colors } from "@/lib/theme";

interface Saved { id: string; bookId: number; chapter: number; verse: number; editionCode: string; reference: string; verseText: string; note: string | null }

function Card({ item, reload }: { item: Saved; reload: () => Promise<void> }) {
  const toast = useToast();
  const [text, setText] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const send = (method: string, body: unknown, ok: string) => run(async () => {
    await api(`/api/reader/saved/${item.id}`, method, body);
    setText(null);
    toast(ok);
    await reload();
  });
  const remove = () => Alert.alert("Remover versículo", "Remover este versículo e sua nota dos salvos?", [{ text: "Cancelar", style: "cancel" }, { text: "Remover", style: "destructive", onPress: () => void send("DELETE", undefined, "Removido dos salvos.") }]);

  return (
    <Panel style={{ gap: 8, padding: 14 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
        <T weight="700" style={{ flex: 1 }}>{item.reference}</T>
        <Chip role="link" onPress={() => go(readerHref({ ...item, edition: item.editionCode, free: true }))}>Abrir versículo</Chip>
      </View>
      <View style={{ padding: 11, borderRadius: 10, backgroundColor: colors.peach }}><T size={15}>“{item.verseText}”</T></View>
      {text !== null ? (
        <>
          <Input label="Nota" multiline maxLength={1000} value={text} onChangeText={setText} />
          <FormError>{error}</FormError>
          <Actions><Btn disabled={busy} onPress={() => void send("PATCH", { note: text.trim() || null }, "Nota atualizada.")}>Salvar nota</Btn><Btn kind="secondary" onPress={() => setText(null)}>Cancelar</Btn></Actions>
        </>
      ) : (
        <>
          {item.note ? <VerseNote>{item.note}</VerseNote> : <Subtle>Sem nota.</Subtle>}
          <FormError>{error}</FormError>
          <Actions style={{ marginTop: 0 }}><Btn kind="secondary" onPress={() => setText(item.note ?? "")}>{item.note ? "Editar nota" : "Adicionar nota"}</Btn><Btn kind="secondary" disabled={busy} onPress={remove}>Remover</Btn></Actions>
        </>
      )}
    </Panel>
  );
}

export default function SavedVerses() {
  const source = useApi<{ groups: { bookId: number; bookName: string; verses: Saved[] }[] }>("/api/reader/saved");
  return (
    <ApiScreen source={source}>
      {({ groups }) => (
        <>
          <PageHead title="Versículos salvos" detail="Seus versículos e notas, agrupados por livro." back="/biblia" />
          {groups.length ? groups.map((g) => (
            <View key={g.bookId}>
              <T h size={21} style={{ marginTop: 22, marginBottom: 10 }}>{g.bookName}</T>
              <Stack>{g.verses.map((v) => <Card key={v.id} item={v} reload={source.reload} />)}</Stack>
            </View>
          )) : <Empty>Abra um capítulo, selecione um versículo e toque em “Salvar” para guardá-lo aqui. A nota é opcional.</Empty>}
        </>
      )}
    </ApiScreen>
  );
}
