import { create } from "zustand";
import { persist } from "zustand/middleware";

export type NsLang = "ja" | "vi";

/** Tùy chọn đọc tài liệu NetSuite: ngôn ngữ nội dung, bật/tắt furigana, tài liệu mở gần nhất. */
interface NetsuiteStore {
  lang: NsLang;
  furigana: boolean;
  lastDeck: string | null;
  /** Bước thực hành đã làm: "slug.bài.loại.số" → true */
  done: Record<string, true>;
  setLang: (lang: NsLang) => void;
  toggleFurigana: () => void;
  visit: (slug: string) => void;
  toggleDone: (key: string) => void;
  /** Xóa đánh dấu thực hành của một tài liệu */
  resetDone: (slug: string) => void;
}

export const useNetsuiteStore = create<NetsuiteStore>()(
  persist(
    (set) => ({
      lang: "ja",
      furigana: true,
      lastDeck: null,
      done: {},
      setLang: (lang) => set({ lang }),
      toggleFurigana: () => set((s) => ({ furigana: !s.furigana })),
      visit: (slug) => set((s) => (s.lastDeck === slug ? s : { lastDeck: slug })),
      toggleDone: (key) =>
        set((s) => {
          const done = { ...s.done };
          if (done[key]) delete done[key];
          else done[key] = true;
          return { done };
        }),
      resetDone: (slug) =>
        set((s) => ({ done: Object.fromEntries(Object.entries(s.done).filter(([k]) => !k.startsWith(`${slug}.`))) as Record<string, true> })),
    }),
    { name: "netsuite-reader", version: 1 }
  )
);
