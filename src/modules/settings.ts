import "server-only";
import { db } from "@/lib/db";

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.setting.findUnique({ where: { key } });
  return row ? (row.value as T) : fallback;
}

export async function setSetting(key: string, value: unknown) {
  await db.setting.upsert({ where: { key }, create: { key, value: value as never }, update: { value: value as never } });
}

export interface CommunitySetting {
  title: string;
  url: string;
  description: string;
}

export const DEFAULT_COMMUNITY: CommunitySetting = {
  title: "Comunidade no WhatsApp",
  url: "",
  description: "Acompanhe inspirações, avisos e os momentos da campanha.",
};

export const registrationOpen = () => getSetting<boolean>("registration_open", true);
