import type { Metadata } from "next";
import { NsHistory } from "@/components/tools/NsHistory";

export const metadata: Metadata = { title: "Lịch sử NetSuite Supporter", robots: { index: false } };

export default function NsHistoryPage() {
  return <NsHistory />;
}
