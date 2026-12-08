import { PLAN } from "./plan";
import { STEP0 } from "./step0";
import { STEP1 } from "./step1";
import type { Deck } from "./types";

/**
 * Các bộ tài liệu NetSuite theo thứ tự tab. Thêm tài liệu mới:
 * 1. tạo file dữ liệu (theo mẫu step1.ts) và thêm vào danh sách dưới đây;
 * 2. chạy `python scripts/generate_netsuite_furigana.py` để sinh furigana.
 */
export const DECKS: Deck[] = [PLAN, STEP0, STEP1];

export const getDeck = (slug: string) => DECKS.find((d) => d.slug === slug);
