import "server-only";
import * as babel from "prettier/plugins/babel";
import * as estree from "prettier/plugins/estree";
import { format } from "prettier/standalone";
import { annotate, CannotParse, convert10, convert20, CONVERTIBLE, detect, type Converted } from "./convert";
import { scan } from "./dev/scan";
import type { Problem } from "./dev/types";

/** Xem script đang có trên NetSuite: nhận phiên bản, chuyển sang 2.1, thêm chú thích, soạn nội dung hỏi đáp. Không lưu code. */
const pretty = (code: string) => format(code, { parser: "babel", plugins: [babel, estree as never], singleQuote: true, printWidth: 110 }).catch(() => code);
const check = (code: string): Problem[] =>
  scan({ "src/script.js": code }, { blueprint: "blank", key: "script", record: "customer", field: "custentity_x", fieldLabel: "x", value: "x" }).problems;

type Json = Record<string, unknown>;
const text = (v: unknown, max = 1_500_000) => (typeof v === "string" ? v.slice(0, max) : "");

export interface ConvertResult extends Converted {
  version: string;
  problems: Problem[];
  choices: Record<string, string[]>;
}

export const scriptOps: Record<string, (a: Json) => unknown> = {
  detect: ({ src, scriptType }) => detect(text(src), text(scriptType, 40)),

  convert: async ({ src, scriptType, type, entries, name, comments }): Promise<ConvertResult | { error: string }> => {
    const code = text(src), found = detect(code, text(scriptType, 40));
    try {
      const picked = entries && typeof entries === "object" ? Object.fromEntries(Object.entries(entries).filter((e): e is [string, string] => typeof e[1] === "string" && !!e[1])) : undefined;
      const r = found.version === "1.0" || found.version === "?" ? convert10(code, { type: text(type, 40) || found.type, entries: picked, name: text(name, 200) }) : convert20(code, found.type);
      const ready = found.version === "1.0" || found.version === "?" ? await pretty(r.code) : r.code;
      return { ...r, code: comments === false ? ready : annotate(ready).code, version: found.version, problems: check(ready), choices: CONVERTIBLE };
    } catch (e) {
      if (e instanceof CannotParse) return { error: e.message };
      throw e;
    }
  },

  annotate: async ({ src }) => {
    try {
      const code = text(src);
      // Code nén hoặc viết dồn một dòng thì không có chỗ đặt chú thích: xuống dòng trước
      return annotate(code.split("\n").some((l) => l.length > 140) ? await pretty(code) : code);
    } catch (e) {
      if (e instanceof CannotParse) return { error: e.message };
      throw e;
    }
  },

  ask: ({ src, converted, name, kind, question }) => ({ text: askText(text(src), text(converted), text(name, 200), text(kind, 20), text(question, 20_000)) }),
  check: ({ src }) => check(text(src)),
};

/** Che chuỗi có vẻ là mật khẩu, khóa API trước khi nội dung rời khỏi công cụ */
const mask = (s: string) =>
  s
    .replace(/((?:pass(?:word|wd)?|secret|token|api_?key|consumer_?key|client_?id|credential|authorization)\w*['"]?\s*[:=]\s*)(['"])(?:(?!\2).)+\2/gi, "$1$2***$2")
    .replace(/(['"])(?:Basic|Bearer|NLAuth)\s[^'"]+\1/g, "$1***$1");

const JOBS: Record<string, string> = {
  explain: "Giải thích code này cho người mới: mục đích, luồng xử lý, từng hàm làm gì, đọc và ghi những record / field nào, điểm dễ sai.",
  review: "So sánh bản gốc và bản 2.1: chỉ ra chỗ hành vi khác nhau (dòng đếm từ 0, checkbox true/false, ngày là Date, tìm kiếm rỗng, governance), xử lý hết các TODO, rồi trả về toàn bộ file 2.1 đã sửa.",
  bugs: "Tìm lỗi và rủi ro: sai API, thiếu xử lý lỗi, governance vượt mức, gọi record.load trong vòng lặp, trường hợp dữ liệu trống. Xếp theo mức nghiêm trọng, kèm số dòng và cách sửa.",
  comment: "Thêm chú thích tiếng Việt giải thích ý nghĩa nghiệp vụ của từng đoạn, không đổi hành vi, rồi trả về toàn bộ file.",
  ask: "Trả lời câu hỏi bên dưới dựa trên code.",
};
function askText(src: string, converted: string, name: string, kind: string, question: string): string {
  const job = Object.hasOwn(JOBS, kind) ? JOBS[kind] : JOBS.ask;
  return mask(
    [
      `NetSuite SuiteScript. Yêu cầu: ${job}`,
      question.trim() && `Câu hỏi / yêu cầu thêm:\n${question.trim()}`,
      "Quy tắc: trả lời bằng tiếng Việt; code viết theo SuiteScript 2.1; chỉ dùng API có thật, không chắc thì nói rõ; nếu trả về code thì trả đủ cả file trong một khối ```javascript.",
      `=== CODE GỐC${name ? `: ${name}` : ""} ===\n${src.trim()}\n=== HẾT ===`,
      converted.trim() && `=== BẢN 2.1 (chuyển tự động) ===\n${converted.trim()}\n=== HẾT ===`,
    ].filter(Boolean).join("\n\n")
  );
}
