import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { api, useAction } from "@/lib/api";
import { permission, setDeviceReminders, syncReminders, type Preference } from "@/lib/reminders";
import { useToast } from "./toast";
import { Actions, Btn, DateField, FormError, Sheet, T } from "./ui";

const SEEN = "acb_push_prompt";

/** Primeiro acesso: convida a ativar o lembrete, uma vez por aparelho. */
export function HomePrompt() {
  const toast = useToast();
  const [time, setTime] = useState<string | null>(null);
  const { busy, error, run } = useAction();

  useEffect(() => {
    void (async () => {
      if ((await AsyncStorage.getItem(SEEN)) || (await permission()) !== "undetermined") return;
      setTime((await api<Preference>("/api/push/preferences")).time);
    })().catch(() => undefined); // convite opcional: sem rede, aparece na próxima vez
  }, []);

  const close = () => { void AsyncStorage.setItem(SEEN, "1"); setTime(null); };
  const submit = () => run(async () => {
    await setDeviceReminders(true);
    await api("/api/push/preferences", "PUT", { enabled: true, time });
    void syncReminders();
    toast("Notificações ativadas.");
    close();
  });

  return (
    <Sheet open={time !== null} title="Ative as notificações" onClose={close}>
      <T>Receba o lembrete diário de leitura e os avisos da igreja.</T>
      <DateField label="Horário do lembrete (Brasília)" mode="time" value={time ?? "07:00"} onChange={setTime} />
      <FormError>{error}</FormError>
      <Actions><Btn disabled={busy} onPress={() => void submit()}>Ativar</Btn><Btn kind="secondary" onPress={close}>Agora não</Btn></Actions>
    </Sheet>
  );
}
