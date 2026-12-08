import type { Metadata } from "next";
import { DECKS, getDeck } from "@/data/netsuite";
import { DeckPage } from "@/components/netsuite/DeckPage";

export const dynamicParams = false;

export function generateStaticParams() {
  return DECKS.map((d) => ({ deck: d.slug }));
}

export async function generateMetadata({ params }: PageProps<"/netsuite/[deck]">): Promise<Metadata> {
  const { deck } = await params;
  const d = getDeck(deck);
  if (!d) return {};
  return {
    title: `NetSuite · ${d.cover.title[0].replace(/\n/g, " ")}`,
    description: d.cover.sub[1],
    robots: { index: false, follow: false },
  };
}

export default async function NetsuiteDeckPage({ params }: PageProps<"/netsuite/[deck]">) {
  const { deck } = await params;
  return <DeckPage slug={deck} mode="slides" />;
}
