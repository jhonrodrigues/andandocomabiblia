import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContentStudio } from "@/components/studio/ContentStudio";
import { campaignToday } from "@/lib/campaign";
import { isDateOnly } from "@/lib/dates";
import { requirePageCapability } from "@/modules/accounts/guards";
import { getPastorDay } from "@/modules/content/pastors";
import { getStudioData } from "@/modules/content/studio";

export const metadata: Metadata = { title: "Preparar meu dia" };

export default async function PastorStudio({ params }: { params: Promise<{ date: string }> }) {
  const user = await requirePageCapability("content:write");
  const { date } = await params;
  const day = isDateOnly(date) ? await getPastorDay(date) : null;
  if (!day || day.pastorId !== user.id) notFound();
  return <ContentStudio mode="pastor" date={date} future={date > campaignToday()} day={day} {...await getStudioData(date)} exitHref="/meus-dias" />;
}
