"use client";

import { createContext, useContext } from "react";
import type { T } from "@/data/netsuite/types";
import { Jp } from "@/components/jlpt-n1/Jp";
import type { NsLang } from "@/store/netsuite-store";
import { cn } from "@/lib/utils";

export const LangCtx = createContext<NsLang>("ja");

const plain = (s: string) => s.replace(/\{([^|}]+)\|[^}]+\}/g, "$1");

/** Một đoạn chữ theo ngôn ngữ đang chọn. Tiếng Nhật có furigana (ẩn/hiện bằng CSS ở khung ngoài). */
export function Tx({ t, className }: { t: T; className?: string }) {
  const lang = useContext(LangCtx);
  if (lang === "vi") return <span className={cn("ns-tx", className)}>{plain(t[1])}</span>;
  return <Jp t={t[0]} vi={false} className={cn("ns-tx", className)} />;
}

export const pick = (t: T, lang: NsLang) => plain(lang === "vi" ? t[1] : t[0]);
