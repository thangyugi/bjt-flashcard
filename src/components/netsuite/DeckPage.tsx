import { notFound } from "next/navigation";
import "./netsuite.css";
import { DECKS, getDeck } from "@/data/netsuite";
import { withFurigana } from "@/data/netsuite/furigana";
import { NS_LABELS } from "@/data/netsuite/labels";
import { Page, PageHeader } from "@/components/ui/page";
import { NetsuiteView, type DeckTab } from "./NetsuiteView";

/** Khung trang NetSuite dùng chung cho chế độ slide và thực hành (server component) */
export function DeckPage({ slug, mode }: { slug: string; mode: "slides" | "practice" }) {
  const deck = getDeck(slug);
  if (!deck || (mode === "practice" && !deck.practice)) notFound();
  const tabs: DeckTab[] = DECKS.map((d) => ({ slug: d.slug, tab: d.tab, slides: d.slides.length + 1, hasPractice: !!d.practice }));
  const total = DECKS.reduce((n, d) => n + d.slides.length + 1, 0);
  const exercises = DECKS.reduce((n, d) => n + (d.practice?.exercises.length ?? 0), 0);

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
        lead={`Tài liệu đào tạo lập trình viên NetSuite: ${DECKS.length} tài liệu, ${total} slide, ${exercises} bài thực hành. Đổi giữa tiếng Nhật (có furigana) và tiếng Việt bằng nút trên thanh công cụ.`}
      />
      <NetsuiteView deck={{ ...withFurigana(deck), file: deck.file }} tabs={tabs} labels={withFurigana(NS_LABELS)} mode={mode} />
    </Page>
  );
}
