import type { Metadata } from "next";
import "@/components/home/home.css";
import { PageHeader, Section } from "@/components/ui/page";
import { ToolBand } from "@/components/tools/ToolBand";

export const metadata: Metadata = {
  title: "Công cụ",
  description: "Các công cụ làm việc của LeoEdu: NetSuite Supporter.",
};

export default function ToolsPage() {
  return (
    <div className="hp flex flex-col gap-10 pt-6 pb-12 sm:gap-12 sm:pt-10 sm:pb-16">
      <PageHeader
        eyebrow={
          <>
            Công cụ <span className="font-mincho tracking-[0.3em] normal-case">道具</span>
          </>
        }
        title="Công cụ"
        lead="Công cụ hỗ trợ công việc hằng ngày, dùng bằng tài khoản LeoEdu của bạn."
      />
      <Section id="tools" title="Danh sách công cụ">
        <ToolBand />
      </Section>
    </div>
  );
}
