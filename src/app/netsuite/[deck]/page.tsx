import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "@/components/netsuite/netsuite.css";
import { DECKS, getDeck } from "@/data/netsuite";
import { withFurigana } from "@/data/netsuite/furigana";
import { NetsuiteView, type DeckTab } from "@/components/netsuite/NetsuiteView";
import { Page, PageHeader } from "@/components/ui/page";

export const dynamicParams = false;

export function generateStaticParams() {
  return DECKS.map((d) => ({ deck: d.slug }));
}

const plainJa = (s: string) => s.replace(/\n/g, " ");

export async function generateMetadata({ params }: PageProps<"/netsuite/[deck]">): Promise<Metadata> {
  const { deck } = await params;
  const d = getDeck(deck);
  if (!d) return {};
  return {
    title: `NetSuite · ${plainJa(d.cover.title[0])}`,
    description: d.cover.sub[1],
    robots: { index: false, follow: false },
  };
}

export default async function NetsuiteDeckPage({ params }: PageProps<"/netsuite/[deck]">) {
  const { deck: slug } = await params;
  const deck = getDeck(slug);
  if (!deck) notFound();
  const tabs: DeckTab[] = DECKS.map((d) => ({ slug: d.slug, tab: d.tab, slides: d.slides.length + 1 }));
  const total = DECKS.reduce((n, d) => n + d.slides.length + 1, 0);

  return (
    <Page className="gap-6 sm:gap-8">
      <PageHeader
        crumbs={[{ label: "Khóa học", href: "/courses" }, { label: "NetSuite" }]}
        eyebrow={
          <>
            NetSuite <span className="font-mincho tracking-[0.2em] normal-case">開発者研修</span>
          </>
        }
        accent="#0f9585"
        size="md"
        title="Học NetSuite"
        lead={`Tài liệu đào tạo lập trình viên NetSuite: ${DECKS.length} tài liệu, ${total} slide. Đổi giữa tiếng Nhật (có furigana) và tiếng Việt bằng nút trên thanh công cụ.`}
      />
      <NetsuiteView deck={{ ...withFurigana(deck), file: deck.file }} tabs={tabs} />
    </Page>
  );
}
