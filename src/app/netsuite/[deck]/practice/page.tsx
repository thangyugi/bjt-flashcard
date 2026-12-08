import type { Metadata } from "next";
import { DECKS, getDeck } from "@/data/netsuite";
import { DeckPage } from "@/components/netsuite/DeckPage";

export const dynamicParams = false;

export function generateStaticParams() {
  return DECKS.filter((d) => d.practice).map((d) => ({ deck: d.slug }));
}

export async function generateMetadata({ params }: PageProps<"/netsuite/[deck]/practice">): Promise<Metadata> {
  const { deck } = await params;
  const d = getDeck(deck);
  if (!d) return {};
  return {
    title: `NetSuite 実習 · ${d.cover.title[0].replace(/\n/g, " ")}`,
    description: `Hướng dẫn thực hành: ${d.cover.title[1]}`,
    robots: { index: false, follow: false },
  };
}

export default async function NetsuitePracticePage({ params }: PageProps<"/netsuite/[deck]/practice">) {
  const { deck } = await params;
  return <DeckPage slug={deck} mode="practice" />;
}
