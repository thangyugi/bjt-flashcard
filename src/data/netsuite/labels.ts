import type { T } from "./types";

/** Nhãn giao diện của phần thực hành (song ngữ, furigana sinh tự động như dữ liệu bài học) */
export const NS_LABELS = {
  slides: ["スライド", "Slide"],
  practice: ["実習", "Thực hành"],
  practiceTitle: ["実習ガイド", "Hướng dẫn thực hành"],
  supplement: [
    "この実習ガイドは講義資料を補う教材です（元のスライドには含まれていません）。",
    "Hướng dẫn này là tài liệu bổ sung cho bài giảng (không có trong file slide gốc).",
  ],
  menuNote: [
    "メニューは日本語版NetSuiteの表示名（括弧内は英語表示）です。バージョンにより名称が少し異なる場合があります。日本語版では「販売注文」は「注文書」と表示されます。",
    "Đường dẫn menu ghi theo tên trên NetSuite tiếng Nhật (trong ngoặc là tên tiếng Anh). Tùy phiên bản, tên có thể hơi khác. Trên NetSuite tiếng Nhật, “販売注文” (đơn bán hàng) hiển thị là “注文書”.",
  ],
  prep: ["準備", "Chuẩn bị"],
  goal: ["目的", "Mục tiêu"],
  steps: ["手順", "Các bước"],
  cases: ["判断問題", "Bài tập ra quyết định"],
  answer: ["答え", "Đáp án"],
  check: ["確認ポイント", "Điểm kiểm tra"],
  related: ["関連スライド", "Slide liên quan"],
  minutes: ["分", "phút"],
  progress: ["進捗", "Tiến độ"],
  reset: ["リセット", "Làm lại"],
  start: ["この講座の実習を始める", "Bắt đầu thực hành bài này"],
  backToSlides: ["スライドに戻る", "Quay lại slide"],
} satisfies Record<string, T>;

export type NsLabels = typeof NS_LABELS;
