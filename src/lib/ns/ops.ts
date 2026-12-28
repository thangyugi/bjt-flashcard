import "server-only";
import { analyze, generate } from "./codegen";
import { DICT, RECIPES, TYPES, UE_TYPES } from "./data";
import { scriptOps } from "./script-ops";
import { lineState, plan, SAMPLE_FLOWS, statusVi } from "./flow";

/**
 * Phần logic của NetSuite Supporter chỉ chạy trên máy chủ: từ điển field, tham chiếu entry point, sinh / phân tích code
 * và tính bước nghiệp vụ. Trình duyệt chỉ nhận kết quả, nên code ở đây không nằm trong extension hay trong giao diện.
 * Không ghi lại đầu vào: tên khách, số đơn, mã hàng đã được giao diện thay bằng ký hiệu trước khi gửi (client/panel.js).
 */

type Json = Record<string, unknown>;
type Entry = { params: string[][]; ret: string; when: string; tip: string };
type ScriptType = { side: string; units: number | string; direct?: boolean; entries: Record<string, Entry> };
const types = TYPES as unknown as Record<string, ScriptType>;
const dict = DICT as unknown as Record<string, string[]>;

export class BadRequest extends Error {}

const own = <T>(obj: Record<string, T>, key: unknown): T => {
  if (typeof key !== "string" || !Object.hasOwn(obj, key)) throw new BadRequest("Không có mục này.");
  return obj[key];
};
const list = (v: unknown, max: number): unknown[] => {
  if (!Array.isArray(v) || v.length > max) throw new BadRequest("Dữ liệu không hợp lệ.");
  return v;
};

/** Dữ liệu giao diện cần ngay khi mở */
export const boot = () => ({
  types: Object.fromEntries(Object.entries(types).map(([k, t]) => [k, Object.keys(t.entries)])),
  recipes: RECIPES,
  flows: SAMPLE_FLOWS,
});

const ops: Record<string, (a: Json) => unknown> = {
  ...scriptOps,

  /** Nhãn chuẩn Nhật / Anh của các field vừa quét */
  dict: ({ ids }) => Object.fromEntries(list(ids, 5000).filter((i): i is string => typeof i === "string" && Object.hasOwn(dict, i)).map((i) => [i, dict[i]])),

  context: ({ type, entry }) => {
    const t = own(types, type);
    return { side: t.side, units: t.units, direct: !!t.direct, entry: own(t.entries, entry), ueTypes: type === "UserEventScript" ? UE_TYPES : null };
  },

  generate: ({ type, entry, fields, lines }) => {
    own(own(types, type).entries, entry);
    return generate(type as string, entry as string, list(fields, 2000) as never, list(lines, 2000) as never);
  },

  analyze: ({ src }) => {
    if (typeof src !== "string") throw new BadRequest("Thiếu nội dung code.");
    return analyze(src);
  },

  /** Trạng thái từng bước, từng dòng hàng của đơn; `pairs` là các [loại chứng từ, mã trạng thái] cần dịch */
  flow: ({ kind, autos, order, item, lineIds, goal, checked, pairs }) => {
    const marks = list(checked, 200);
    const steps = list(autos, 200).map((auto, i) => ({ title: "", need: "", auto: typeof auto === "string" ? auto : "", i }));
    const run = plan as unknown as (f: unknown, o: unknown) => { steps: Json[]; end: number; next: Json | null; remaining: unknown[] };
    const p = run({ kind, steps }, { order, item, lineIds, goal, isChecked: (s: { i: number }) => !!marks[s.i] });
    const lines = ((order as { lines?: { id: unknown }[] } | null)?.lines ?? []).map((l) => [String(l.id), lineState(l as never, kind as never)]);
    return {
      steps: p.steps.map(({ state, text, target, docs, blocked, manual, inGoal, meta }) => ({ state, text, target, docs: (docs as { id: string }[]).map((d) => d.id), blocked, manual, inGoal, meta })),
      end: p.end,
      next: p.next ? p.next.index : null,
      remaining: p.remaining.length,
      lines: Object.fromEntries(lines),
      status: list(pairs, 2000).map((x) => statusVi((x as never[])[0], (x as never[])[1])),
    };
  },
};

export async function runOp(op: unknown, args: unknown): Promise<unknown> {
  return own(ops, op)((args && typeof args === "object" ? args : {}) as Json);
}
