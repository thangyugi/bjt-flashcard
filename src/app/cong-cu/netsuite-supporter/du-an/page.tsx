import type { Metadata } from "next";
import { Suspense } from "react";
import { DevHome } from "@/components/tools/dev/DevHome";

export const metadata: Metadata = { title: "Dự án NetSuite", robots: { index: false } };

export default function NsProjectsPage() {
  return (
    <Suspense>
      <DevHome />
    </Suspense>
  );
}
