import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { BadRequest } from "../ops";
import type { Config, Files } from "./types";

/** Mẫu dự án. Nội dung file nằm ở netsuite-supporter/templates/<id>, build gộp vào dist/templates.json. */
export const BLUEPRINTS = [
  { id: "bulk", name: "Màn hình tìm kiếm và cập nhật hàng loạt", scripts: ["Suitelet", "Client Script", "Map/Reduce"], text: "Có ô điều kiện, danh sách tick chọn, popup xác nhận, cập nhật chạy nền." },
  { id: "form", name: "Kiểm tra khi nhập trên form", scripts: ["Client Script"], text: "Điền sẵn giá trị, báo lỗi ngay khi nhập, chặn nút lưu." },
  { id: "userevent", name: "Xử lý khi mở hoặc lưu bản ghi", scripts: ["User Event"], text: "Luôn chạy trên server, kể cả khi lưu bằng CSV import hoặc script." },
  { id: "batch", name: "Xử lý hàng loạt theo lịch", scripts: ["Map/Reduce"], text: "Tìm các bản ghi chưa xử lý và cập nhật từng bản ghi, đặt lịch chạy." },
  { id: "restlet", name: "API cho hệ thống khác", scripts: ["RESTlet"], text: "Hệ thống bên ngoài đọc và ghi dữ liệu NetSuite." },
  { id: "blank", name: "Bắt đầu từ trang trống", scripts: ["Suitelet"], text: "Một màn hình tối giản để tự viết tiếp." },
];

export const DEFAULTS: Config = { blueprint: "bulk", key: "cust_upd", record: "customer", field: "custentity_training_status", fieldLabel: "研修ステータス", value: "PROCESSED" };

const RULES: [keyof Config, RegExp, string][] = [
  ["key", /^[a-z][a-z0-9_]{1,17}$/, "Mã dự án: 2–18 ký tự, chỉ chữ thường, số và dấu gạch dưới, bắt đầu bằng chữ."],
  ["record", /^[a-z][a-z0-9_]{1,40}$/, "Loại record: chỉ chữ thường, số và gạch dưới, ví dụ customer."],
  ["field", /^[a-z][a-z0-9_]{1,40}$/, "Field ID: chỉ chữ thường, số và gạch dưới, ví dụ custentity_training_status."],
  ["fieldLabel", /^[^'"`\\$\r\n]{1,60}$/, "Tên field: 1–60 ký tự, không có dấu nháy, dấu $ hay dấu \\."],
  ["value", /^[^'"`\\$\r\n]{1,60}$/, "Giá trị: 1–60 ký tự, không có dấu nháy, dấu $ hay dấu \\."],
];

export function checkConfig(raw: unknown): Config {
  const c = { ...DEFAULTS, ...(raw && typeof raw === "object" ? (raw as Partial<Config>) : {}) };
  if (!BLUEPRINTS.some((b) => b.id === c.blueprint)) throw new BadRequest("Không có mẫu này.");
  for (const [k, re, msg] of RULES) if (typeof c[k] !== "string" || !re.test(c[k])) throw new BadRequest(msg);
  return { blueprint: c.blueprint, key: c.key, record: c.record, field: c.field, fieldLabel: c.fieldLabel, value: c.value };
}

/** Điều kiện tìm và cột theo loại record: [id, nhãn, kiểu, field, phép so sánh, nguồn] */
const ID = ["custpage_id_filter", "ID", "TEXT", "entityid", "is"];
const DATES = [
  ["custpage_from", "作成日 From", "DATE", "datecreated", "onorafter"],
  ["custpage_to", "作成日 To", "DATE", "datecreated", "onorbefore"],
];
const NAME = ["custpage_name", "名前", "TEXT", "companyname", "contains"];
const SEARCHES: Record<string, { filters: string[][]; columns: string[][] }> = {
  customer: {
    filters: [
      ["custpage_name", "顧客名", ...NAME.slice(2)],
      [ID[0], "顧客ID", ...ID.slice(2)],
      ["custpage_status", "ステータス", "SELECT", "entitystatus", "anyof", "customerstatus"],
      ["custpage_category", "カテゴリ", "SELECT", "category", "anyof", "customercategory"],
      ...DATES,
    ],
    columns: [["entityid", "顧客ID"], ["companyname", "顧客名"], ["entitystatus", "ステータス"], ["category", "カテゴリ"], ["datecreated", "作成日"]],
  },
  vendor: { filters: [NAME, ID, ...DATES], columns: [["entityid", "ID"], ["companyname", "名前"], ["datecreated", "作成日"]] },
  item: {
    filters: [[ID[0], "アイテム名", "TEXT", "itemid", "is"], ["custpage_from", "作成日 From", "DATE", "created", "onorafter"], ["custpage_to", "作成日 To", "DATE", "created", "onorbefore"]],
    columns: [["itemid", "アイテム名"], ["displayname", "表示名"], ["created", "作成日"]],
  },
};
const OTHER = {
  filters: [[ID[0], "名前", "TEXT", "name", "is"], ["custpage_from", "作成日 From", "DATE", "created", "onorafter"], ["custpage_to", "作成日 To", "DATE", "created", "onorbefore"]],
  columns: [["name", "名前"], ["created", "作成日"]],
};
const searchOf = (record: string) => SEARCHES[record] ?? (/item$/.test(record) ? SEARCHES.item : OTHER);

let cache: Promise<Record<string, Files>> | null = null;
const templates = () => (cache ??= readFile(path.join(process.cwd(), "netsuite-supporter", "dist", "templates.json"), "utf8").then((t) => JSON.parse(t) as Record<string, Files>));

export async function createFiles(c: Config, title: string): Promise<Files> {
  const s = searchOf(c.record);
  const q = (v: string) => `'${v}'`;
  const vars: Record<string, string> = {
    KEY: c.key,
    TITLE: title.replace(/['"`\\$\r\n]|\*\//g, " ").trim() || "NetSuite",
    RECORD: c.record,
    FIELD: c.field,
    FIELD_LABEL: c.fieldLabel,
    VALUE: c.value,
    FILTERS: s.filters.map(([id, label, type, field, op, source]) => `      { id: ${q(id)}, label: ${q(label)}, type: ${q(type)}, field: ${q(field)}, operator: ${q(op)}${source ? `, source: ${q(source)}` : ""} },`).join("\n"),
    COLUMNS: s.columns.map(([name, label]) => `      { name: ${q(name)}, label: ${q(label)} },`).join("\n"),
  };
  const fill = (t: string) => t.replace(/__(KEY|TITLE|RECORD|FIELD_LABEL|FIELD|VALUE|FILTERS|COLUMNS)__/g, (_, k: string) => vars[k]);
  const files = Object.fromEntries(Object.entries((await templates())[c.blueprint]).map(([name, text]) => [fill(name), fill(text)]));
  files["tests/du-lieu.json"] = sampleData(c);
  return files;
}

/** Dữ liệu mẫu (bịa) cho phần chạy thử */
function sampleData(c: Config) {
  const names = ["株式会社あおい商事", "北川工業株式会社", "みなと物流株式会社", "株式会社さくら食品", "東和システム株式会社", "山手電機株式会社", "株式会社はやぶさ", "西日本建材株式会社", "株式会社つばめ薬品", "緑川商店", "株式会社うみかぜ", "停止中株式会社"];
  const status = [["13", "顧客-受注"], ["7", "リード-見込みあり"], ["10", "見込み客-提案中"]];
  const category = [["1", "法人"], ["2", "個人"], ["3", "代理店"]];
  const pair = ([value, text]: string[]) => ({ value, text });
  const rows = names.map((name, i) => {
    const date = `2026/${String(i + 1).padStart(2, "0")}/15`;
    const code = `C${String(1001 + i)}`;
    const base = { id: String(101 + i), isinactive: i === 11 ? "T" : "F", [c.field]: "" };
    if (c.record === "customer") return { ...base, entityid: code, companyname: name, entitystatus: pair(status[i % 3]), category: pair(category[i % 3]), datecreated: date };
    if (searchOf(c.record) === SEARCHES.item) return { ...base, itemid: code, displayname: name, created: date };
    if (c.record === "vendor") return { ...base, entityid: code, companyname: name, datecreated: date };
    return { ...base, name: code, created: date };
  });
  return JSON.stringify({ records: { [c.record]: rows }, lists: { customerstatus: status, customercategory: category } }, null, 2) + "\n";
}

/** Đoán loại script từ câu chữ trong yêu cầu (Việt / Nhật / Anh). Chỉ là gợi ý theo từ khóa. */
const HINTS: [script: string, re: RegExp, why: string][] = [
  ["Suitelet", /suitelet|màn hình|画面|検索条件|screen/i, "cần một màn hình riêng"],
  ["Client Script", /client script|popup|ポップアップ|ダイアログ|bấm|ボタン|trên form|入力チェック/i, "cần phản ứng ngay trên trình duyệt (popup, kiểm tra khi nhập)"],
  ["Map/Reduce", /map\s*\/?\s*reduce|hàng loạt|一括|非同期|chạy nền|số lượng lớn|大量/i, "xử lý nhiều bản ghi, cần chạy nền"],
  ["User Event", /user event|khi lưu|保存時|sau khi lưu|trước khi lưu|beforesubmit|aftersubmit|csv import/i, "phải chạy mỗi khi bản ghi được lưu, bằng bất kỳ cách nào"],
  ["Scheduled / Map/Reduce theo lịch", /định kỳ|hằng ngày|hàng ngày|theo lịch|スケジュール|毎日|毎月|定期|バッチ/i, "chạy tự động theo lịch"],
  ["RESTlet", /restlet|\bapi\b|webhook|hệ thống ngoài|外部システム|連携/i, "hệ thống khác gọi vào NetSuite"],
  ["Workflow (không cần code)", /phê duyệt|duyệt đơn|承認|approval/i, "luồng phê duyệt thường làm bằng SuiteFlow, chỉ viết code khi SuiteFlow không đủ"],
];
export function suggest(spec: string) {
  const found = HINTS.filter(([, re]) => re.test(spec)).map(([script, re, why]) => ({ script, why, word: re.exec(spec)![0] }));
  const has = (s: string) => found.some((f) => f.script.startsWith(s));
  const blueprint = has("Suitelet") && has("Map/Reduce") ? "bulk" : has("Suitelet") ? "blank" : has("RESTlet") ? "restlet" : has("Scheduled") || has("Map/Reduce") ? "batch" : has("User Event") ? "userevent" : has("Client") ? "form" : "blank";
  const field = /\bcust(?:entity|body|col|item|record)_[a-z0-9_]+/.exec(spec)?.[0];
  return { found, blueprint, field };
}
