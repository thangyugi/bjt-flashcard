import type { Metadata } from "next";
import { NsAdmin } from "@/components/tools/NsAdmin";

export const metadata: Metadata = { title: "Quản lý NetSuite Supporter", robots: { index: false } };

export default function ToolsAdminPage() {
  return <NsAdmin />;
}
