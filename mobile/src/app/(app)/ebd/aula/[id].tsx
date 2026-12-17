import { Directory, File, Paths } from "expo-file-system";
import { useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import { useState } from "react";
import { Linking, View } from "react-native";
import { LessonRating } from "@/components/LessonRating";
import { ApiScreen } from "@/components/Screen";
import { useToast } from "@/components/toast";
import { Actions, Btn, FormError, go, Input, Label, PageHead, Panel, Row, SLOT_TIME, Stack, Subtle, T } from "@/components/ui";
import { api, API_URL, authHeaders, useAction, useApi } from "@/lib/api";
import { longDate, weekdayShort } from "@/lib/dates";
import { readerHref } from "@/lib/reading";
import { colors } from "@/lib/theme";
import type { Lesson } from "@/lib/types";

const H = ({ children, size = 21 }: { children: string; size?: number }) => <T h size={size} style={{ marginBottom: 11 }}>{children}</T>;

function Materials({ items }: { items: Lesson["materials"] }) {
  const toast = useToast();
  const { busy, run } = useAction();
  const open = (m: Lesson["materials"][number]) => run(async () => {
    try {
      if (m.kind === "LINK") return void (await Linking.openURL(m.url!));
      toast("Abrindo material…");
      // O arquivo exige login: baixa com o token e entrega ao visualizador do sistema.
      const dir = new Directory(Paths.cache, "materiais", m.id);
      dir.create({ intermediates: true, idempotent: true });
      const file = new File(dir, (m.fileName ?? "material").replace(/[^\p{L}\p{N}._ -]/gu, "_"));
      if (file.exists) file.delete();
      await Sharing.shareAsync((await File.downloadFileAsync(`${API_URL}/api/ebd/materials/${m.id}`, file, { headers: authHeaders() })).uri, { dialogTitle: m.label });
    } catch {
      toast("Não foi possível abrir o material. Tente novamente.");
    }
  });
  return (
    <Panel style={{ marginTop: 19 }}>
      <H>Materiais</H>
      <Stack>{items.map((m) => <Row key={m.id} icon={m.kind === "FILE" ? "save" : "share"} title={m.label} detail={m.kind === "FILE" ? (m.fileName ?? "") : (m.url ?? "").replace(/^https?:\/\//, "").split("/")[0]} onPress={() => { if (!busy) void open(m); }} />)}</Stack>
    </Panel>
  );
}

function Challenge({ lesson, reload }: { lesson: Lesson; reload: () => Promise<void> }) {
  const toast = useToast();
  const { busy, error, run } = useAction();
  const done = lesson.challengeDone;
  const toggle = () => run(async () => {
    await api(`/api/ebd/lessons/${lesson.id}/challenge`, "PUT", { done: !done });
    toast(done ? "Desafio desmarcado." : "Desafio cumprido!");
    await reload();
  });
  return <><Actions><Btn kind={done ? "secondary" : "primary"} selected={done} disabled={busy} onPress={() => void toggle()}>{done ? "Desafio cumprido ✓" : "Cumpri o desafio"}</Btn></Actions><FormError>{error}</FormError></>;
}

function Note({ lesson }: { lesson: Lesson }) {
  const toast = useToast();
  // Só o valor inicial vem do servidor: recarregar a tela não apaga o que a pessoa está escrevendo.
  const [body, setBody] = useState(lesson.note);
  const { busy, error, run } = useAction();
  const save = () => run(async () => {
    await api(`/api/ebd/lessons/${lesson.id}/note`, "PUT", { body });
    toast(body.trim() ? "Anotação salva." : "Anotação apagada.");
  });
  return (
    <Panel style={{ marginTop: 19 }}>
      <H>Minhas anotações</H>
      <Input label="Só você vê o que escrever aqui." multiline maxLength={5000} value={body} onChangeText={setBody} style={{ minHeight: 160 }} />
      <FormError>{error}</FormError>
      <Actions><Btn kind="secondary" disabled={busy} onPress={() => void save()}>Salvar anotação</Btn></Actions>
    </Panel>
  );
}

export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const source = useApi<Lesson>(`/api/ebd/lessons/${id}`);
  return (
    <ApiScreen source={source}>
      {(l) => {
        const weekDone = l.week.filter((d) => d.total && d.done === d.total).length;
        const base = l.baseText?.ref;
        return (
          <>
            <PageHead title={l.title} detail={[longDate(l.date), SLOT_TIME[l.slot], l.teacher].filter(Boolean).join(" · ")} back="/ebd" />
            <Panel style={{ gap: 19 }}>
              {l.baseText ? <View><Label>Texto-base</Label><T h size={25} style={{ marginTop: 4 }}>{l.baseText.text}</T>{base ? <Actions><Btn kind="secondary" icon="book" href={readerHref({ ...base, free: true })}>Ler na Bíblia</Btn></Actions> : null}</View> : null}
              {l.keyVerses.length ? <View><H size={25}>Versículos-chave</H>{l.keyVerses.map((v, i) => <T key={i} accessibilityRole={v.ref ? "link" : undefined} onPress={v.ref ? () => go(readerHref({ ...v.ref!, free: true })) : undefined} style={{ paddingVertical: 5, textDecorationLine: v.ref ? "underline" : "none" }}>•  {v.text}</T>)}</View> : null}
              {l.summary ? <View><H size={25}>Esboço</H>{l.summary.split(/\n{2,}/).map((p, i) => <T key={i} style={{ marginTop: i ? 13 : 0 }}>{p}</T>)}</View> : null}
              {l.questions.length ? <View><H size={25}>Para refletir e conversar</H>{l.questions.map((q, i) => <View key={i} style={{ flexDirection: "row", gap: 8, marginTop: i ? 6 : 0 }}><T>{i + 1}.</T><T style={{ flex: 1 }}>{q}</T></View>)}</View> : null}
            </Panel>
            {l.challenge || l.memoryVerse ? (
              <Panel style={{ marginTop: 19, backgroundColor: colors.peach }}>
                <H>Para a semana</H>
                {l.memoryVerse ? <><Label>Versículo para memorizar</Label><T style={{ marginTop: 6, marginBottom: 14 }}>{l.memoryVerse}</T></> : null}
                {l.challenge ? <><Label>Desafio prático</Label><T>{l.challenge}</T></> : null}
              </Panel>
            ) : null}
            {l.materials.length ? <Materials items={l.materials} /> : null}
            {l.challenge ? <Challenge lesson={l} reload={source.reload} /> : null}
            {l.week.length ? (
              <Panel style={{ marginTop: 19 }}>
                <H>Leituras da semana</H>
                <Subtle>{weekDone} de {l.week.length} {l.week.length === 1 ? "dia concluído" : "dias concluídos"} no plano. Chegue à aula com a leitura em dia.</Subtle>
                <Stack style={{ marginTop: 19 }}>{l.week.map((d) => { const ok = !!d.total && d.done === d.total; return <Row key={d.date} icon={ok ? "check" : "book"} href={`/leitura/${d.date}`} title={`${weekdayShort(d.date)} · ${d.references.join(", ")}`} detail={ok ? "Concluído" : `${d.done} de ${d.total} capítulos`} />; })}</Stack>
              </Panel>
            ) : null}
            <Note lesson={l} />
            {l.rating.canRate ? <LessonRating lessonId={l.id} initial={l.rating.mine} reload={source.reload} /> : null}
          </>
        );
      }}
    </ApiScreen>
  );
}
