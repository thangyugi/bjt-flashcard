import { create } from "zustand";
import { persist } from "zustand/middleware";

export type NsLang = "ja" | "vi";

/** Tùy chọn đọc tài liệu NetSuite: ngôn ngữ nội dung, bật/tắt furigana, tài liệu mở gần nhất. */
interface NetsuiteStore {
  lang: NsLang;
  furigana: boolean;
  lastDeck: string | null;
  setLang: (lang: NsLang) => void;
  toggleFurigana: () => void;
  visit: (slug: string) => void;
}

export const useNetsuiteStore = create<NetsuiteStore>()(
  persist(
    (set) => ({
      lang: "ja",
      furigana: true,
      lastDeck: null,
      setLang: (lang) => set({ lang }),
      toggleFurigana: () => set((s) => ({ furigana: !s.furigana })),
      visit: (slug) => set((s) => (s.lastDeck === slug ? s : { lastDeck: slug })),
    }),
    { name: "netsuite-reader", version: 1 }
  )
);
