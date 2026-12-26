import { useCallback, useEffect, useState } from "react";
import { AppState, Linking, View } from "react-native";
import { ApiScreen } from "@/components/Screen";
import { useToast } from "@/components/toast";
import { Btn, Check, DateField, FormError, PageHead, Panel, Status, Subtle } from "@/components/ui";
import { api, useAction, useApi } from "@/lib/api";
import { permission, setDeviceReminders, syncReminders, type Preference } from "@/lib/reminders";

function ReminderForm({ initial, reload }: { initial: Preference; reload: () => Promise<void> }) {
  const toast = useToast();
  const [enabled, setEnabled] = useState(initial.enabled);
  const [time, setTime] = useState(initial.time);
  const [perm, setPerm] = useState<Awaited<ReturnType<typeof permission>>>("undetermined");
  const { busy, error, run } = useAction();
  const check = useCallback(() => void permission().then(setPerm).catch(() => undefined), []);
  useEffect(() => {
    check();
    // A pessoa pode liberar nos ajustes e voltar.
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") check(); });
    return () => sub.remove();
  }, [check]);

  const submit = () => run(async () => {
    try {
      await setDeviceReminders(enabled);
    } catch (e) {
      // Sem permissão não finge que ligou; falha ao desligar nunca impede salvar a preferência.
      if (enabled) { setEnabled(false); throw e; }
    } finally {
      check();
    }
    await api("/api/push/preferences", "PUT", { enabled, time });
    await Promise.all([syncReminders(), reload()]);
    toast("Preferência salva.");
  });

  return (
    <Panel>
      <Check label="Receber lembrete de leitura e avisos da igreja" checked={enabled} onChange={setEnabled} />
      <DateField label="Horário local (Brasília)" mode="time" value={time} onChange={setTime} />
      {perm === "unsupported" ? <Status>Este ambiente de teste não mostra notificações. A preferência é salva e o aviso funciona no app instalado.</Status> : null}
      {perm === "denied" ? <><Status>As notificações estão bloqueadas neste aparelho. Libere nos ajustes para receber lembretes.</Status><View style={{ marginTop: 10 }}><Btn small kind="secondary" onPress={() => void Linking.openSettings()}>Abrir ajustes</Btn></View></> : null}
      <Subtle style={{ marginTop: 19 }}>O lembrete não é enviado se você já concluiu a leitura do dia.</Subtle>
      <FormError>{error}</FormError>
      <View style={{ marginTop: 13 }}><Btn icon="bell" disabled={busy} onPress={() => void submit()}>Salvar lembrete</Btn></View>
    </Panel>
  );
}

export default function Reminders() {
  const source = useApi<Preference>("/api/push/preferences");
  return <ApiScreen source={source}>{(pref) => <><PageHead title="Lembrete diário" detail="Escolha um horário para fazer a leitura." back="/perfil" /><ReminderForm initial={pref} reload={source.reload} /></>}</ApiScreen>;
}
