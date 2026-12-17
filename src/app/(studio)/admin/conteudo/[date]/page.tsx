import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContentStudio } from "@/components/studio/ContentStudio";
import { campaignToday } from "@/lib/campaign";
import { isDateOnly } from "@/lib/dates";
import { requirePageCapability } from "@/modules/accounts/guards";
import { CONTENT_KINDS } from "@/modules/content/labels";
import { getPastorDay } from "@/modules/content/pastors";
import { getStudioData } from "@/modules/content/studio";

export const metadata: Metadata = { title: "Preparar o dia" };

export default async function TeamStudio({ params, searchParams }: { params: Promise<{ date: string }>; searchParams: Promise<{ etapa?: string }> }) {
  await requirePageCapability("plan:manage");
  const [{ date }, { etapa }] = await Promise.all([params, searchParams]);
  if (!isDateOnly(date)) notFound();
  const [data, day] = await Promise.all([getStudioData(date), getPastorDay(date)]);
  return <ContentStudio mode="team" date={date} future={date > campaignToday()} day={day} {...data} start={CONTENT_KINDS.find((k) => k === etapa)} exitHref={`/conteudo?data=${date}`} />;
}
