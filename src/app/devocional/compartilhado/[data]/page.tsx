import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { PageHead } from "@/components/ui/primitives";
import { campaignToday } from "@/lib/campaign";
import { isDateOnly, longDateWithWeekday } from "@/lib/dates";
import { getSessionUser } from "@/modules/accounts/session";
import { getPublished } from "@/modules/content/service";

type Props = { params: Promise<{ data: string }> };

const reading = cache(async (date: string) => {
  if (!isDateOnly(date) || date > campaignToday()) notFound();
  const devotional = await getPublished(date, "DEVOTIONAL");
  if (!devotional) notFound();
  const [verse, prayer] = await Promise.all([getPublished(date, "VERSE"), getPublished(date, "PRAYER")]);
  return { devotional, verse, prayer };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { data } = await params;
  const { devotional, verse } = await reading(data);
  const description = [longDateWithWeekday(data), verse?.title].filter(Boolean).join(" · ");
  const origin = process.env.APP_URL || "http://localhost:3010";
  return {
    title: devotional.title,
    description,
    openGraph: {
      title: devotional.title, description, siteName: "Andando com a Bíblia",
      url: new URL(`/devocional/compartilhado/${data}`, origin),
      images: [{ url: new URL("/assets/icon-512.png", origin), width: 512, height: 512, alt: "Andando com a Bíblia" }],
    },
  };
}

export default async function SharedDevotional({ params }: Props) {
  const { data } = await params;
  const { devotional, verse, prayer } = await reading(data);
  const user = await getSessionUser();
  return (
    <AppShell user={user}>
      <PageHead title={devotional.title} detail={longDateWithWeekday(data)} />
      <article style={{ maxWidth: "68ch", lineHeight: 1.7 }}>
        {verse && <blockquote><p>{verse.body}</p><cite>{verse.title}</cite></blockquote>}
        {devotional.body.split(/\n{2,}/).map((paragraph, i) => <p key={i}>{paragraph}</p>)}
        {prayer && <section><h2>Oração</h2>{prayer.body.split(/\n{2,}/).map((paragraph, i) => <p key={i}>{paragraph}</p>)}</section>}
        {user && <p><a href={`/devocional/hoje?data=${data}`}>Abrir jornada do devocional</a></p>}
        <p><a href="https://play.google.com/store/apps/details?id=com.lagoinhaalphaville.andandocomabiblia">Baixar no Google Play</a></p>
      </article>
    </AppShell>
  );
}
