import { parse, type Node } from "acorn";
import { ancestor } from "acorn-walk";

/* eslint-disable @typescript-eslint/no-explicit-any -- cây cú pháp ESTree của acorn không có kiểu chi tiết */

const namesOf = (p: any): string[] =>
  !p
    ? []
    : p.type === "Identifier"
      ? [p.name]
      : p.type === "ObjectPattern"
        ? p.properties.flatMap((x: any) => namesOf(x.value ?? x.argument))
        : p.type === "ArrayPattern"
          ? p.elements.flatMap(namesOf)
          : namesOf(p.left ?? p.argument);

const declared = (body: any[]) => body.flatMap((s) => (s.type === "VariableDeclaration" ? s.declarations.flatMap((d: any) => namesOf(d.id)) : []));

/**
 * Chèn cờ debug: tại mỗi dòng được chọn, ghi lại giá trị các biến đang thấy được, rồi `debugger` để dừng khi F12 đang mở.
 * Không thêm dòng mới, nên số dòng trong lỗi và trong F12 vẫn khớp với editor. Trả về các dòng thật sự đặt được cờ.
 */
export function instrument(file: string, src: string, lines: number[], pause: boolean): { code: string; placed: number[] } {
  if (!lines.length) return { code: src, placed: [] };
  const points: { line: number; start: number; vars: string[] }[] = [];
  try {
    const visit = (block: any, up: Node[]) => {
      const body: any[] = block.body ?? block.consequent;
      if (!Array.isArray(body)) return;
      for (const s of body) {
        const vars = new Set<string>();
        for (const a of up as any[]) {
          if (/Function/.test(a.type)) for (const n of a.params.flatMap(namesOf)) vars.add(n);
          if (a.type === "CatchClause") for (const n of namesOf(a.param)) vars.add(n);
          if (/^For/.test(a.type)) for (const n of declared([a.init ?? a.left].filter(Boolean))) vars.add(n);
          if (a.type === "BlockStatement") for (const n of declared(a.body)) vars.add(n);
        }
        points.push({ line: s.loc.start.line, start: s.start, vars: [...vars].reverse() });
      }
    };
    ancestor(parse(src, { ecmaVersion: 2023, locations: true }), {
      BlockStatement: (n, _: unknown, up) => visit(n, up),
      SwitchCase: (n, _: unknown, up) => visit(n, up),
    });
  } catch {
    return { code: src, placed: [] };
  }
  points.sort((a, b) => a.start - b.start);
  const at = new Map<number, (typeof points)[number]>();
  for (const l of lines) {
    const p = points.find((x) => x.line >= l); // dòng trống hoặc giữa câu lệnh: dời xuống câu lệnh kế tiếp
    if (p) at.set(p.start, p);
  }
  let code = src;
  for (const p of [...at.values()].sort((a, b) => b.start - a.start))
    code = `${code.slice(0, p.start)}__mark(${JSON.stringify(file)},${p.line},{${p.vars.map((v) => `${v}:()=>${v}`).join(",")}});${pause ? "debugger;" : ""}${code.slice(p.start)}`;
  return { code, placed: [...at.values()].map((p) => p.line) };
}
