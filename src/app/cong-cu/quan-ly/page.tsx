import type { Metadata } from "next";
import { NsAdmin } from "@/components/tools/NsAdmin";

export const metadata: Metadata = { title: "Duyệt tài khoản NetSuite Supporter", robots: { index: false } };

export default function ToolsAdminPage() {
  return <NsAdmin />;
}
