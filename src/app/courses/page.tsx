import type { Metadata } from "next";
import "@/components/home/home.css";
import { homeCatalog } from "@/lib/home/catalog";
import { CourseBand } from "@/components/home/CourseBand";
import { PageHeader, Section } from "@/components/ui/page";
import { NetsuiteBand } from "@/components/netsuite/NetsuiteBand";

export const metadata: Metadata = {
  title: "Khóa học",
  description: "Các khóa học: JLPT N1 (ngữ pháp kể thành truyện), phát âm IPA, OCI AI Foundations, từ vựng BJT, Claude Certified Architect – Professional (CCAR-P).",
};

/** Danh sách khóa học: cùng các cột khóa học như trang chủ (hình nét, số liệu thật, tiến độ khi đăng nhập). */
export default function CoursesPage() {
  const catalog = homeCatalog();
  const { totals } = catalog;
  return (
    <div className="hp flex flex-col gap-10 pt-6 pb-12 sm:gap-12 sm:pt-10 sm:pb-16">
      <PageHeader
        eyebrow={
          <>
            Khóa học <span className="font-mincho tracking-[0.3em] normal-case">講座</span>
          </>
        }
        title="Khóa học"
        lead={`${totals.courses} khóa, ${totals.lessons.toLocaleString("vi-VN")} bài, ${totals.items.toLocaleString("vi-VN")} mục học. Tiến độ của bạn được lưu vào tài khoản và đồng bộ trên mọi thiết bị.`}
      />
      <CourseBand catalog={catalog} />
      <Section
        id="training"
        eyebrow={
          <>
            Tài liệu đào tạo <span className="font-mincho tracking-[0.3em] normal-case">研修</span>
          </>
        }
        title="Đào tạo NetSuite"
      >
        <NetsuiteBand />
      </Section>
    </div>
  );
}
