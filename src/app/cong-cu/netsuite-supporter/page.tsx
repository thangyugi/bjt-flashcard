import type { Metadata } from "next";
import { NsTool } from "@/components/tools/NsTool";

export const metadata: Metadata = { title: "NetSuite Supporter", description: "Bật NetSuite Supporter trên trình duyệt này và quản lý thiết bị." };

export default function NetsuiteSupporterPage() {
  return <NsTool />;
}
