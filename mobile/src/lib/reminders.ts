import AsyncStorage from "@react-native-async-storage/async-storage";
import { isRunningInExpoGo } from "expo";
import { Platform } from "react-native";
import { api } from "./api";
import { upcomingReminders, type Plan } from "./reading";

export interface Preference { enabled: boolean; time: string }

const OPT_IN = "acb_reminders_device";
const PUSH_TOKEN = "acb_push_token";
const CHANNEL = "leitura";
// shortcut: lembretes ficam agendados no aparelho (iOS aceita 64); quem passar 60 dias sem abrir o app deixa de receber.
const MAX = 60;

/** O Expo Go do Android não carrega o módulo de notificações; no app instalado funciona. */
export const remindersSupported = !(Platform.OS === "android" && isRunningInExpoGo());

// Importado só quando suportado: no Expo Go do Android o próprio import lança erro.
async function lib() {
  const N = await import("expo-notifications");
  N.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
  return N;
}

export async function permission(): Promise<"unsupported" | "undetermined" | "granted" | "denied"> {
  if (!remindersSupported) return "unsupported";
  const p = await (await lib()).getPermissionsAsync();
  return p.granted ? "granted" : p.canAskAgain ? "undetermined" : "denied";
}

/** Liga ou desliga os lembretes neste aparelho. Ao ligar, pede a permissão do sistema. */
export async function setDeviceReminders(on: boolean) {
  if (!remindersSupported) return;
  if (on) {
    const N = await lib();
    // No Android 13+ o canal precisa existir antes do pedido de permissão.
    if (Platform.OS === "android") await N.setNotificationChannelAsync(CHANNEL, { name: "Lembrete de leitura", importance: N.AndroidImportance.DEFAULT });
    if (!(await N.requestPermissionsAsync()).granted) throw new Error("Permissão de notificações não concedida. Ative nos ajustes do aparelho para receber lembretes.");
    await AsyncStorage.setItem(OPT_IN, "1");
  } else {
    await AsyncStorage.removeItem(OPT_IN);
    await (await lib()).cancelAllScheduledNotificationsAsync();
    await unregisterPush();
  }
}

let queue: Promise<void> = Promise.resolve();

/** Registra este aparelho para os avisos enviados pelo servidor (painel, EBD e medalhas). */
async function registerPush() {
  const N = await lib();
  // O servidor envia para este canal; sem ele o Android descarta o aviso.
  if (Platform.OS === "android") await N.setNotificationChannelAsync("avisos", { name: "Avisos", importance: N.AndroidImportance.HIGH });
  // O sistema pode nunca responder sem rede; sem limite, a fila travaria também a saída da conta.
  const { data: endpoint } = await Promise.race([
    N.getExpoPushTokenAsync(),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Tempo esgotado ao registrar o aparelho")), 15_000)),
  ]);
  // Guardado antes do envio: se a resposta se perder, sair da conta ainda remove o aparelho.
  await AsyncStorage.setItem(PUSH_TOKEN, endpoint);
  await api("/api/push/subscribe", "POST", { endpoint });
}

/** Tira este aparelho dos avisos. Precisa da sessão ainda válida. */
export function unregisterPush() {
  const done = queue.then(async () => {
    const endpoint = await AsyncStorage.getItem(PUSH_TOKEN);
    if (!endpoint) return;
    await api("/api/push/subscribe", "DELETE", { endpoint });
    await AsyncStorage.removeItem(PUSH_TOKEN);
  });
  queue = done.catch(() => undefined);
  return done;
}

/** Refaz a agenda com o plano e a preferência atuais: dia já concluído não avisa. */
export function syncReminders() {
  queue = queue.then(async () => {
    if (!remindersSupported || !(await AsyncStorage.getItem(OPT_IN)) || (await permission()) !== "granted") return;
    await registerPush().catch(() => undefined); // sem push, os lembretes do aparelho continuam
    const [plan, pref] = await Promise.all([api<Plan>("/api/plan"), api<Preference>("/api/push/preferences")]);
    const N = await lib();
    // Desligou (ou saiu da conta) enquanto buscava: não reagendar.
    if (!(await AsyncStorage.getItem(OPT_IN))) return;
    await N.cancelAllScheduledNotificationsAsync();
    if (!pref.enabled) return;
    for (const r of upcomingReminders(plan.days, pref.time, new Date(), MAX)) {
      await N.scheduleNotificationAsync({
        content: { title: "Hora da leitura", body: `Hoje: ${r.title}`, data: { url: `/leitura/${r.date}` } },
        trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
      });
    }
  }).catch(() => undefined); // agenda antiga continua valendo; a próxima abertura tenta de novo
  return queue;
}

/** Chama `open` com o caminho da notificação tocada, inclusive a que abriu o app. */
export function onReminderTap(open: (url: string) => void) {
  if (!remindersSupported) return () => {};
  let remove = () => {};
  let cancelled = false;
  void lib().then((N) => {
    if (cancelled) return;
    const handle = (r: { notification: { request: { content: { data?: Record<string, unknown> | null } } } } | null) => {
      const url = r?.notification.request.content.data?.url;
      if (typeof url === "string" && url.startsWith("/")) { N.clearLastNotificationResponse(); open(url); }
    };
    handle(N.getLastNotificationResponse());
    const sub = N.addNotificationResponseReceivedListener(handle);
    remove = () => sub.remove();
  }).catch(() => undefined);
  return () => { cancelled = true; remove(); };
}
