import { PLAN } from "./plan";
import { STEP0 } from "./step0";
import { STEP0_PRACTICE } from "./step0-practice";
import { STEP1 } from "./step1";
import { STEP1_PRACTICE } from "./step1-practice";
import type { Deck } from "./types";

/**
 * Các bộ tài liệu NetSuite theo thứ tự tab. Thêm tài liệu mới:
 * 1. tạo file dữ liệu (theo mẫu step1.ts) và thêm vào danh sách dưới đây;
 *    (tùy chọn) thêm hướng dẫn thực hành theo mẫu step1-practice.ts;
 * 2. chạy `python scripts/generate_netsuite_furigana.py` để sinh furigana.
 */
export const DECKS: Deck[] = [
  PLAN,
  { ...STEP0, practice: STEP0_PRACTICE },
  { ...STEP1, practice: STEP1_PRACTICE },
];

export const getDeck = (slug: string) => DECKS.find((d) => d.slug === slug);
