import { useEffect, useState } from "react";
import { Alert, FlatList, Linking, Pressable, TextInput, View } from "react-native";
import { api, API_URL, useAction } from "@/lib/api";
import { colors } from "@/lib/theme";
import { Btn, FormError, s, Sheet, T } from "./ui";

interface Comment { id: string; author: string; body: string; createdAt: string; mine: boolean }
interface Page { items: Comment[]; total: number; nextBefore: string | null }
const MAX = 500;

function ago(iso: string) {
  const minutes = Math.floor(Math.max(0, Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  if (minutes < 1440) return `há ${Math.floor(minutes / 60)} h`;
  if (minutes < 10080) return `há ${Math.floor(minutes / 1440)} d`;
  return iso.slice(5, 10).split("-").reverse().join("/");
}

const Link = ({ children, onPress }: { children: string; onPress: () => void }) => <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 36, justifyContent: "center", alignSelf: "flex-start" }}><T size={12} weight="600" color={colors.slate} style={{ textDecorationLine: "underline" }}>{children}</T></Pressable>;

export function VideoComments({ date, open, onClose, onTotal }: { date: string; open: boolean; onClose: () => void; onTotal: (total: number) => void }) {
  const [page, setPage] = useState<Page | null>(null);
  const [text, setText] = useState("");
  const [reported, setReported] = useState<ReadonlySet<string>>(new Set());
  const list = useAction();
  const form = useAction();
  const runList = list.run;

  const change = (p: Page) => { setPage(p); onTotal(p.total); };
  const url = `/api/video-social/comments?date=${date}`;
  const load = () => runList(async () => change(await api<Page>(url)));
  useEffect(() => {
    if (open && !page) void load();
    // Busca só ao abrir: a lista carregada continua valendo enquanto a tela existir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const more = () => runList(async () => {
    const next = await api<Page>(`${url}&before=${encodeURIComponent(page!.nextBefore!)}`);
    change({ ...next, items: [...page!.items, ...next.items] });
  });
  const without = (id: string) => change({ ...page!, items: page!.items.filter((c) => c.id !== id), total: Math.max(0, page!.total - 1) });
  const remove = (id: string) => Alert.alert("Excluir comentário", "Excluir o seu comentário?", [{ text: "Cancelar", style: "cancel" }, { text: "Excluir", style: "destructive", onPress: () => void runList(async () => { await api(`/api/video-social/comments/${id}`, "DELETE"); without(id); }) }]);
  const report = (id: string) => Alert.alert("Denunciar comentário", "Denunciar este comentário à equipe?", [{ text: "Cancelar", style: "cancel" }, { text: "Denunciar", style: "destructive", onPress: () => void runList(async () => {
    const { hidden } = await api<{ hidden: boolean }>(`/api/video-social/comments/${id}/report`, "POST");
    if (hidden) without(id);
    else setReported((r) => new Set(r).add(id));
  }) }]);
  const block = (c: Comment) => Alert.alert(`Bloquear ${c.author}?`, "Você deixa de ver os comentários dessa pessoa. Para desfazer, vá em Perfil → Pessoas bloqueadas.", [{ text: "Cancelar", style: "cancel" }, { text: "Bloquear", style: "destructive", onPress: () => void runList(async () => {
    await api(`/api/video-social/comments/${c.id}/block`, "POST");
    change(await api<Page>(url));
  }) }]);
  const submit = () => form.run(async () => {
    const { comment } = await api<{ comment: Comment }>("/api/video-social/comments", "POST", { date, body: text.trim() });
    setText("");
    change({ items: [comment, ...(page?.items ?? [])], total: (page?.total ?? 0) + 1, nextBefore: page?.nextBefore ?? null });
  });

  return (
    <Sheet open={open} title={page ? `Comentários  ${page.total}` : "Comentários"} onClose={onClose} flush height="78%">
      <FlatList data={page?.items ?? []} keyExtractor={(c) => c.id} style={{ flex: 1, borderTopWidth: 1, borderColor: colors.line }} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 10 }} keyboardShouldPersistTaps="handled"
        ListHeaderComponent={list.error ? <View style={{ paddingVertical: 12, gap: 6 }}><T size={14} color={colors.rust} accessibilityRole="alert">{list.error}</T>{page ? null : <Link onPress={() => void load()}>Tentar de novo</Link>}</View> : undefined}
        ListEmptyComponent={list.error ? undefined : <T size={14} color={colors.slate} style={{ textAlign: "center", paddingVertical: 26 }}>{page ? "Ainda não há comentários. Seja o primeiro a compartilhar o que este vídeo despertou." : "Carregando comentários…"}</T>}
        ListFooterComponent={page?.nextBefore ? <View style={{ alignItems: "center", marginTop: 8 }}><Btn kind="secondary" disabled={list.busy} onPress={() => void more()}>{list.busy ? "Carregando…" : "Ver mais comentários"}</Btn></View> : undefined}
        renderItem={({ item: c }) => (
          <View style={{ paddingTop: 12, borderBottomWidth: 1, borderColor: colors.line }}>
            <View style={{ flexDirection: "row", gap: 8, alignItems: "baseline" }}><T size={13} weight="700">{c.author}</T><T size={12} color={colors.slate}>{ago(c.createdAt)}</T></View>
            <T size={15} style={{ marginTop: 3 }}>{c.body}</T>
            {c.mine ? <Link onPress={() => remove(c.id)}>Excluir</Link> : (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
                {reported.has(c.id) ? <T size={12} color={colors.slate} style={{ paddingVertical: 9 }}>Denunciado</T> : <Link onPress={() => report(c.id)}>Denunciar</Link>}
                <Link onPress={() => block(c)}>Bloquear</Link>
              </View>
            )}
          </View>
        )} />
      <View style={{ padding: 14, paddingTop: 10, borderTopWidth: 1, borderColor: colors.line }}>
        <TextInput accessibilityLabel="Escreva um comentário" placeholder="Escreva um comentário…" placeholderTextColor={colors.slate} multiline maxLength={MAX} value={text} onChangeText={setText} style={[s.input, { minHeight: 56, maxHeight: 120, borderRadius: 14, backgroundColor: "#fff", textAlignVertical: "top" }]} />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8 }}>
          <T size={12} weight={text.length > MAX - 80 ? "700" : "400"} color={text.length > MAX - 80 ? colors.rust : colors.slate}>{text.length}/{MAX}</T>
          <Btn kind="inverse" disabled={!text.trim() || form.busy} onPress={() => void submit()}>{form.busy ? "Enviando…" : "Enviar"}</Btn>
        </View>
        <T size={12} color={colors.slate} style={{ marginTop: 8 }}>Ao enviar, você concorda com as <T size={12} color={colors.slate} accessibilityRole="link" onPress={() => void Linking.openURL(`${API_URL}/suporte#regras`)} style={{ textDecorationLine: "underline" }}>regras dos comentários</T>.</T>
        <FormError>{form.error}</FormError>
      </View>
    </Sheet>
  );
}
