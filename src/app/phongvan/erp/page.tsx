import type { Metadata } from "next";
import { ERP_TABS } from "@/data/interview/erp-mensetsu";
import { withFurigana } from "@/data/jlpt-n1/furigana";
import { ErpReader } from "@/components/interview/ErpReader";
import { Page } from "@/components/ui/page";

// Trang riêng: chỉ mở từ /phongvan, không cho máy tìm kiếm lập chỉ mục
export const metadata: Metadata = {
  title: "面接 · Oracle ERP",
  robots: { index: false, follow: false },
};

export default function ErpMensetsuPage() {
  return (
    <Page className="gap-6 sm:gap-8">
      <header className="flex flex-col gap-2">
        <span className="font-jp text-[14px] font-bold tracking-[0.12em] text-ink-3">面接 · Oracle Fusion ERP</span>
        <h1 className="font-jp text-[clamp(28px,3.6vw,44px)] leading-tight font-black text-ink">ハ・スアン・タン</h1>
        <p className="max-w-[62ch] text-[15px] leading-relaxed text-ink-2">
          Kịch bản phỏng vấn: tự giới thiệu, kinh nghiệm dự án, các BIP đã làm, cách làm BIP & UT, hỏi đáp. Bấm vào một
          đoạn (hoặc dùng phím ↑ ↓) để đánh dấu chỗ đang đọc.
        </p>
      </header>
      <div className="w-full max-w-[960px]">
        <ErpReader tabs={withFurigana(ERP_TABS)} />
      </div>
    </Page>
  );
}
