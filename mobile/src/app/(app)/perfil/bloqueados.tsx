import { ApiScreen } from "@/components/Screen";
import { useToast } from "@/components/toast";
import { Btn, Empty, FormError, PageHead, Row, Stack } from "@/components/ui";
import { api, useAction, useApi } from "@/lib/api";

export default function Blocked() {
  const source = useApi<{ items: { id: string; name: string }[] }>("/api/video-social/blocks");
  const toast = useToast();
  const { busy, error, run } = useAction();
  const unblock = (id: string) => run(async () => {
    await api(`/api/video-social/blocks/${id}`, "DELETE");
    toast("Pessoa desbloqueada.");
    await source.reload();
  });
  return (
    <ApiScreen source={source}>
      {({ items }) => (
        <>
          <PageHead title="Pessoas bloqueadas" detail="Você não vê os comentários de quem está nesta lista." back="/perfil" />
          <FormError>{error}</FormError>
          {items.length ? (
            <Stack>{items.map((b) => <Row key={b.id} icon="user" title={b.name} right={<Btn small kind="secondary" disabled={busy} label={`Desbloquear ${b.name}`} onPress={() => void unblock(b.id)}>Desbloquear</Btn>} />)}</Stack>
          ) : <Empty>Você não bloqueou ninguém.</Empty>}
        </>
      )}
    </ApiScreen>
  );
}
