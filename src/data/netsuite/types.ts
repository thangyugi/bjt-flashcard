/**
 * Tài liệu đào tạo NetSuite: mỗi bộ slide (pptx) là một "deck", mỗi slide là một danh sách khối.
 * Chữ luôn là cặp [tiếng Nhật, tiếng Việt]. Tiếng Nhật giữ nguyên văn 100% so với file gốc;
 * furigana được sinh tự động (scripts/generate_netsuite_furigana.py → furigana.json), không cần tự gõ.
 */
export type T = readonly [ja: string, vi: string];

/** Màu vạch / số theo file gốc */
export type Tone = "navy" | "teal" | "blue" | "orange";

export type Block =
  /** Lưới thẻ: tiêu đề + đoạn nội dung (thẻ có vạch màu bên trái). `inline`: tiêu đề bên trái, nội dung bên phải */
  | { kind: "cards"; cols: 2 | 3; inline?: boolean; items: { h: T; body: T[]; tone?: Tone }[] }
  /** Chuỗi bước có số, nối bằng mũi tên (quy trình, lộ trình) */
  | { kind: "flow"; items: { n: string; h: T; body?: T; tone?: Tone }[]; end?: string }
  /** Danh sách gạch đầu dòng có nhãn */
  | { kind: "list"; label: T; items: T[]; soft?: boolean }
  /** Lịch trình: mốc thời gian + nội dung */
  | { kind: "timeline"; label: T; items: { t: T; label: T }[] }
  /** Bảng thuật ngữ: từ + giải thích */
  | { kind: "terms"; label: T; items: { h: T; body: T }[] }
  /** Khung mục tiêu nổi bật */
  | { kind: "goal"; label: T; body: T; sub?: T }
  /** Các bước thao tác đánh số */
  | { kind: "steps"; label: T; items: T[] }
  /** Câu hỏi kiểm tra + đáp án cho giảng viên */
  | { kind: "quiz"; items: { q: T; label: T; a: T }[] }
  /** Các ý chính đánh số (tổng kết) */
  | { kind: "points"; items: T[] }
  /** Dòng ghi chú / kết luận cuối slide. `dark`: nền đậm */
  | { kind: "note"; body: T; dark?: boolean };

export interface Cover {
  kicker?: T;
  title: T;
  sub: T;
  badge?: T;
  lines?: T[];
  foot?: T;
  /** Ghi chú nguồn hình (giữ như file gốc) */
  credit?: T;
}

export interface Slide {
  title: T;
  sub?: T;
  /** `split`: các khối (trừ note) xếp thành 2 cột trên màn rộng */
  layout?: "split";
  blocks: Block[];
}

export interface Deck {
  /** Đường dẫn /netsuite/[slug] */
  slug: string;
  /** Nhãn ngắn trên tab */
  tab: T;
  /** Số bước (Step 0, Step 1…) hiện trên huy hiệu mỗi slide; trống với tài liệu tổng quan */
  step?: string;
  /** Tên file gốc */
  file: string;
  image: string;
  cover: Cover;
  slides: Slide[];
  /** Hướng dẫn thực hành (tài liệu bổ sung) */
  practice?: Practice;
}

/** Một bước thực hành: nội dung, đường dẫn menu (giao diện tiếng Anh) và ghi chú tùy chọn */
export interface PracticeStep {
  t: T;
  /** Đường dẫn menu NetSuite, vd. "Customization > Lists, Records, & Fields > Lists > New" */
  path?: string;
  note?: T;
}

/** Bài tập ra quyết định: đề bài + đáp án (ẩn đến khi bấm xem) */
export interface PracticeCase {
  q: T;
  a: T;
}

export interface Exercise {
  title: T;
  /** Số slide liên quan trong bài học (đánh số như trên trang, bìa = 1) */
  slides: number[];
  minutes: number;
  goal: T;
  steps: PracticeStep[];
  cases?: PracticeCase[];
  /** Kết quả cần kiểm tra sau khi làm xong */
  check: T[];
}

/** Hướng dẫn thực hành bổ sung (không có trong file gốc), bám nội dung từng bài */
export interface Practice {
  intro: T;
  /** Chuẩn bị môi trường trước khi làm */
  prep: T[];
  exercises: Exercise[];
}
