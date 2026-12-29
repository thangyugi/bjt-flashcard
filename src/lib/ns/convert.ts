import "server-only";
import { parse } from "acorn";
import { full, fullAncestor } from "acorn-walk";
import { TYPES } from "./data";

/* eslint-disable @typescript-eslint/no-explicit-any -- cây cú pháp ESTree của acorn không có kiểu chi tiết */

/**
 * Chuyển SuiteScript 1.0 / 2.0 sang 2.1 theo quy tắc, không đoán ý nghĩa nghiệp vụ:
 * - Hàm cũ được giữ nguyên, chỉ thay từng lời gọi nlapi… bằng lời gọi 2.1 tương ứng; entry point 2.1 gọi lại hàm cũ.
 * - Chỗ khác nhau giữa hai đời (dòng đếm từ 1 → 0, 'T'/'F' → true/false, tìm kiếm rỗng trả null) được giữ đúng hành vi cũ.
 * - Lời gọi không có quy tắc thì để nguyên và ghi TODO, không bao giờ bỏ qua trong im lặng.
 */
export interface Note {
  line: number;
  /** todo: chưa chuyển được, phải sửa tay. check: đã chuyển, nên xem lại */
  level: "todo" | "check";
  text: string;
}
export interface Converted {
  code: string;
  notes: Note[];
  type: string;
  functions: string[];
  entries: Record<string, string>;
}
export class CannotParse extends Error {}

const read = (src: string): any => {
  try {
    return parse(src, { ecmaVersion: 2023, sourceType: "script", locations: true, allowReturnOutsideFunction: true });
  } catch (e: any) {
    throw new CannotParse(`Không đọc được code (dòng ${e.loc?.line ?? "?"}): ${String(e.message).replace(/ \(\d+:\d+\)$/, "")}`);
  }
};

const SS_TYPE: Record<string, string> = {
  CLIENT: "ClientScript", USEREVENT: "UserEventScript", SCHEDULED: "ScheduledScript", MAPREDUCE: "MapReduceScript", SCRIPTLET: "Suitelet",
  RESTLET: "Restlet", MASSUPDATE: "MassUpdateScript", ACTION: "WorkflowActionScript", PORTLET: "Portlet",
};

/** Phiên bản thật của code. Nội dung code đáng tin hơn cột API Version. */
export function detect(src: string, scriptType?: string): { version: string; type: string; latest: boolean; note: string } {
  const code = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  const old = /\bnl(api|obj)[A-Z]/.test(code), amd = /\b(define|require)\s*\(/.test(code);
  const tag = /@NApiVersion\s+([\w.]+)/i.exec(src)?.[1]?.toLowerCase();
  const type = /@NScriptType\s+(\w+)/i.exec(src)?.[1] ?? SS_TYPE[String(scriptType).toUpperCase()] ?? "";
  const named = Object.values(SS_TYPE).find((t) => t.toLowerCase() === type.toLowerCase()) ?? "";
  if (amd) {
    const version = tag ?? "2.x";
    return { version, type: named, latest: version === "2.1" && !old, note: old ? "Code 2.x nhưng còn gọi hàm nlapi… của 1.0." : tag ? (version === "2.x" ? "@NApiVersion 2.x: NetSuite tự chọn bản 2.x để chạy." : "") : "Thiếu @NApiVersion." };
  }
  return { version: old ? "1.0" : "?", type: named, latest: false, note: old ? "" : "Không thấy hàm nlapi… lẫn define: có thể là file thư viện JavaScript." };
}

/* ───── Entry point ───── */
const HOOKS: Record<string, [entry: string, name: RegExp, call: string][]> = {
  UserEventScript: [
    ["beforeLoad", /before_?load/i, "context.type, context.form, context.request"],
    ["beforeSubmit", /before_?submit/i, "context.type"],
    ["afterSubmit", /after_?submit/i, "context.type"],
  ],
  ClientScript: [
    ["pageInit", /page_?init/i, "context.mode"],
    ["saveRecord", /save_?record|on_?save/i, ""],
    ["validateField", /validate_?field/i, "context.sublistId, context.fieldId, LINE"],
    ["fieldChanged", /field_?change/i, "context.sublistId, context.fieldId, LINE"],
    ["postSourcing", /post_?sourc/i, "context.sublistId, context.fieldId"],
    ["lineInit", /line_?init/i, "context.sublistId"],
    ["validateLine", /validate_?line/i, "context.sublistId"],
    ["validateInsert", /validate_?insert/i, "context.sublistId"],
    ["validateDelete", /validate_?delete/i, "context.sublistId"],
    ["sublistChanged", /recalc/i, "context.sublistId, context.operation"],
  ],
  Suitelet: [["onRequest", /suitelet|main|on_?request|execute|start/i, "context.request, context.response"]],
  ScheduledScript: [["execute", /schedule|main|execute|start|run/i, "context.type"]],
  Restlet: [["get", /get/i, "input"], ["post", /post|create/i, "input"], ["put", /put|update/i, "input"], ["delete", /delete|remove/i, "input"]],
  MassUpdateScript: [["each", /mass|update|each|main/i, "context.type, context.id"]],
  WorkflowActionScript: [["onAction", /action|main|execute/i, ""]],
};
export const CONVERTIBLE = Object.fromEntries(Object.entries(HOOKS).map(([k, v]) => [k, v.map(([e]) => e)]));

function guessType(fns: any[], src: string): string {
  for (const t of ["UserEventScript", "ClientScript"]) if (fns.some((f) => HOOKS[t].some(([, re]) => re.test(f.id.name)))) return t;
  if (fns.some((f) => f.params.length === 2 && /^req/i.test(f.params[0].name ?? "") && /^res/i.test(f.params[1].name ?? ""))) return "Suitelet";
  return /\b(alert|confirm|window|document)\b/.test(src) ? "ClientScript" : "ScheduledScript";
}
function guessEntries(type: string, fns: any[], ast: any): Record<string, string> {
  const called = new Set<string>();
  full(ast, (n: any) => void (n.type === "CallExpression" && n.callee.type === "Identifier" && called.add(n.callee.name)));
  const out: Record<string, string> = {}, used = new Set<string>();
  for (const [entry, re] of HOOKS[type]) {
    const free = fns.filter((f) => !used.has(f.id.name));
    const hit =
      free.find((f) => f.id.name.toLowerCase() === entry.toLowerCase()) ??
      (type === "Suitelet" ? free.find((f) => f.params.length === 2 && /^req/i.test(f.params[0].name ?? "")) : undefined) ??
      free.find((f) => re.test(f.id.name) && !called.has(f.id.name)) ??
      // Loại script chỉ có một entry point: hàm không ai gọi chính là hàm chính
      (HOOKS[type].length === 1 ? free.filter((f) => !called.has(f.id.name)).at(-1) : undefined);
    if (hit) used.add((out[entry] = hit.id.name));
  }
  return out;
}

/* ───── Giá trị cố định ───── */
const FIELD_TYPE: Record<string, string> = {
  text: "TEXT", email: "EMAIL", phone: "PHONE", date: "DATE", datetimetz: "DATETIMETZ", datetime: "DATETIMETZ", currency: "CURRENCY", float: "FLOAT", integer: "INTEGER", checkbox: "CHECKBOX",
  select: "SELECT", url: "URL", timeofday: "TIMEOFDAY", textarea: "TEXTAREA", multiselect: "MULTISELECT", image: "IMAGE", inlinehtml: "INLINEHTML", password: "PASSWORD",
  help: "HELP", percent: "PERCENT", longtext: "LONGTEXT", richtext: "RICHTEXT", file: "FILE", label: "LABEL", radio: "RADIO",
};
const FILE_TYPE: Record<string, string> = { PLAINTEXT: "PLAINTEXT", CSV: "CSV", PDF: "PDF", XMLDOC: "XMLDOC", HTMLDOC: "HTMLDOC", EXCEL: "EXCEL", JAVASCRIPT: "JAVASCRIPT", JSON: "JSON", ZIP: "ZIP", PNGIMAGE: "PNGIMAGE", JPGIMAGE: "JPGIMAGE", WORD: "WORD" };

const HELPERS: Record<string, { needs: string[]; text: (m: (n: string) => string) => string }> = {
  isTrue: { needs: [], text: () => "// Checkbox: 1.0 trả 'T'/'F', 2.1 trả true/false\nconst isTrue = (v) => v === true || v === 'T';" },
  isFalse: { needs: [], text: () => "const isFalse = (v) => v === false || v === 'F';" },
  runSearch: {
    needs: ["search"],
    text: (m) => `// Giữ cách tìm kiếm cũ: tối đa 1000 dòng, không có kết quả thì trả null
const runSearch = (type, id, filters, columns) => {
  const list = (v) => (v ? [].concat(v) : []);
  const isExpression = Array.isArray(filters) && ['string', 'undefined'].includes(typeof (Array.isArray(filters[0]) ? '' : filters[0]));
  const s = id ? ${m("search")}.load({ id }) : ${m("search")}.create({ type, filters: list(filters), columns: list(columns) });
  if (id && isExpression && filters.length) s.filterExpression = s.filterExpression.length ? [s.filterExpression, 'and', filters] : filters;
  else if (id && filters) s.filters = s.filters.concat(filters);
  if (id && columns) s.columns = s.columns.concat(columns);
  const rows = s.run().getRange({ start: 0, end: 1000 });
  return rows.length ? rows : null;
};`,
  },
  lookup: {
    needs: ["search"],
    text: (m) => `// Giữ cách đọc nhanh cũ: một field trả giá trị, nhiều field trả object
const lookup = (type, id, fields, asText) => {
  const row = ${m("search")}.lookupFields({ type, id, columns: fields });
  const one = (k) => {
    const v = row[k];
    if (Array.isArray(v)) return v.map((x) => (asText ? x.text : x.value)).join(',');
    return v === true ? 'T' : v === false ? 'F' : v;
  };
  return Array.isArray(fields) ? Object.fromEntries(fields.map((k) => [k, one(k)])) : one(fields);
};`,
  },
  toValues: { needs: [], text: () => "const toValues = (fields, values) => Object.fromEntries([].concat(fields).map((f, i) => [f, [].concat(values)[i]]));" },
  toDate: { needs: ["format"], text: (m) => `// getValue của field ngày trong 2.1 đã là Date, chỉ chuỗi mới cần đổi\nconst toDate = (v) => (v instanceof Date ? v : ${m("format")}.parse({ value: v, type: ${m("format")}.Type.DATE }));` },
  addDays: { needs: [], text: () => "const addDays = (date, days) => {\n  const d = new Date(date);\n  d.setDate(d.getDate() + Number(days));\n  return d;\n};" },
  addMonths: { needs: [], text: () => "const addMonths = (date, months) => {\n  const d = new Date(date);\n  d.setMonth(d.getMonth() + Number(months));\n  return d;\n};" },
};
const MODULE_PATH: Record<string, string> = { serverWidget: "N/ui/serverWidget" };

/** Hàm nlapi… trả về loại đối tượng nào, để biết phương thức gọi sau đó thuộc đối tượng gì */
const RETURNS: Record<string, string> = {
  nlapiLoadRecord: "record", nlapiCreateRecord: "record", nlapiCopyRecord: "record", nlapiTransformRecord: "record", nlapiGetNewRecord: "record", nlapiGetOldRecord: "record",
  nlapiSearchRecord: "results", nlapiGetContext: "context", nlapiCreateForm: "form", nlapiLoadFile: "file", nlapiCreateFile: "file", nlapiXMLToPDF: "file", nlapiRequestURL: "http",
  nlapiLoadSearch: "search", nlapiCreateSearch: "search", nlapiGetField: "field", nlapiGetLineItemField: "field", nlobjSearchColumn: "column", nlobjSearchFilter: "filter",
};
const METHOD_RETURNS: Record<string, string> = { addField: "field", addSubList: "sublist", addSubmitButton: "button", addButton: "button", runSearch: "resultset", getResults: "results", getField: "field" };
const CONTEXT_USER: Record<string, string> = { getUser: "id", getEmail: "email", getName: "name", getRole: "role", getRoleId: "roleId", getDepartment: "department", getLocation: "location", getSubsidiary: "subsidiary" };

const kids = (n: any): any[] => {
  const out: any[] = [];
  for (const [k, v] of Object.entries(n)) {
    if (k === "loc") continue;
    for (const x of Array.isArray(v) ? v : [v]) if (x && typeof x === "object" && typeof (x as any).type === "string" && "start" in x) out.push(x);
  }
  return out.sort((a, b) => a.start - b.start).filter((x, i, all) => !i || x.start >= all[i - 1].end); // {a}: key và value trùng chỗ
};
const str = (n: any): string | undefined => (n?.type === "Literal" && typeof n.value === "string" ? n.value : undefined);
const none = (n: any) => !n || (n.type === "Literal" && n.value === null) || (n.type === "Identifier" && n.name === "undefined");
const simple = (n: any) => ["Identifier", "Literal", "MemberExpression", "CallExpression"].includes(n.type);

export function convert10(src: string, want: { type?: string; entries?: Record<string, string>; name?: string } = {}): Converted {
  const ast = read(src);
  const fns: any[] = ast.body.flatMap((n: any) =>
    n.type === "FunctionDeclaration" ? [n] : n.type === "VariableDeclaration" ? n.declarations.filter((d: any) => /Function/.test(d.init?.type ?? "")).map((d: any) => ({ id: d.id, params: d.init.params })) : []
  );
  const type = want.type && Object.hasOwn(HOOKS, want.type) ? want.type : guessType(fns, src);
  const functions = fns.map((f) => f.id.name as string);
  const entries = want.entries ? Object.fromEntries(Object.entries(want.entries).filter(([e, f]) => HOOKS[type].some(([x]) => x === e) && functions.includes(f))) : guessEntries(type, fns, ast);
  const client = type === "ClientScript";
  const server = type === "UserEventScript" || type === "WorkflowActionScript";

  const taken = new Set<string>();
  full(ast, (n: any) => void (n.type === "Identifier" && taken.add(n.name)));
  const unique = (name: string) => {
    let x = name;
    for (let i = 0; taken.has(x); i++) x = i ? `${name}_${i}` : `ns${name[0].toUpperCase()}${name.slice(1)}`;
    return x;
  };
  const mods = new Map<string, string>(), helpers = new Map<string, string>();
  const mod = (name: string) => {
    if (!mods.has(name)) mods.set(name, unique(name));
    return mods.get(name)!;
  };
  const help = (name: string) => {
    if (!helpers.has(name)) {
      helpers.set(name, unique(name));
      HELPERS[name].needs.forEach(mod);
    }
    return helpers.get(name)!;
  };
  let usesNew = false, usesOld = false;
  const newName = unique("newRecord"), oldName = unique("oldRecord");

  const notes: Note[] = [], pending: Note[] = [], told = new Set<string>();
  const note = (n: any, level: Note["level"], text: string) => {
    if (level === "check" && told.has(text)) return;
    told.add(text);
    const x = { line: n.loc.start.line, level, text };
    notes.push(x);
    pending.push(x);
  };

  /* Loại đối tượng của biến, suy ra từ chỗ gán */
  const kinds = new Map<string, string>();
  const kindOf = (n: any): string => {
    if (!n) return "";
    if (n.type === "Identifier") return kinds.get(n.name) ?? "";
    if (n.type === "LogicalExpression") return kindOf(n.left);
    if (n.type === "MemberExpression" && n.computed) return kindOf(n.object) === "results" ? "result" : kindOf(n.object) === "columns" ? "column" : "";
    if (n.type === "ArrayExpression") return kindOf(n.elements[0]) === "column" ? "columns" : "";
    if (n.type === "NewExpression" || n.type === "CallExpression") {
      if (n.callee.type === "Identifier") return RETURNS[n.callee.name] ?? "";
      if (n.callee.type === "MemberExpression" && !n.callee.computed) return METHOD_RETURNS[n.callee.property.name] ?? "";
    }
    return "";
  };
  const learn = (name: string, k: string) => void (k && kinds.set(name, kinds.has(name) && kinds.get(name) !== k ? "" : k));
  for (const [entry, fn] of Object.entries(entries)) {
    const params: any[] = fns.find((f) => f.id.name === fn).params;
    const roles = entry === "onRequest" ? ["request", "response"] : entry === "beforeLoad" ? ["", "form", "request"] : [];
    roles.forEach((k, i) => params[i]?.name && learn(params[i].name, k));
  }
  for (let i = 0; i < 2; i++)
    full(ast, (n: any) => {
      if (n.type === "VariableDeclarator" && n.id.type === "Identifier") learn(n.id.name, kindOf(n.init));
      if (n.type === "AssignmentExpression" && n.left.type === "Identifier") learn(n.left.name, kindOf(n.right));
      if (n.type === "AssignmentExpression" && n.left.type === "MemberExpression" && n.left.computed && n.left.object.type === "Identifier" && kindOf(n.right) === "column") learn(n.left.object.name, "columns");
      if (n.type === "CallExpression" && n.callee.property?.name === "forEachResult" && n.arguments[0]?.params?.[0]?.name) learn(n.arguments[0].params[0].name, "result");
    });
  const searches = /\bnlapi(SearchRecord|LoadSearch|CreateSearch)\b/.test(src);
  // 2.1 chỉ cho selectNewLine / commitLine trên bản ghi mở ở chế độ dynamic
  const dynamic = /\.\s*(selectNewLineItem|selectLineItem|commitLineItem|setCurrentLineItemValue|getCurrentLineItemValue)\s*\(/.test(src);

  /* Viết lại */
  const obj = (o: Record<string, string | undefined>) => {
    const p = Object.entries(o).filter(([, v]) => v !== undefined);
    return `{ ${p.map(([k, v]) => (k === v ? k : `${k}: ${v}`)).join(", ")} }`;
  };
  const splice = (n: any): string => {
    let text = "", at = n.start;
    const body: any[] = Array.isArray(n.body) ? n.body : n.type === "SwitchCase" ? n.consequent : [];
    for (const c of kids(n)) {
      text += src.slice(at, c.start);
      const mark = pending.length;
      const got = out(c);
      if (body.includes(c)) {
        const fresh = pending.splice(mark);
        const pad = /(^|\n)[ \t]*$/.test(src.slice(0, c.start));
        text += fresh.map((x) => (pad ? `// ${x.level === "todo" ? "TODO" : "XEM LẠI"}: ${x.text}\n` : `/* ${x.level === "todo" ? "TODO" : "XEM LẠI"}: ${x.text} */ `)).join("");
      }
      text += got;
      at = c.end;
    }
    return text + src.slice(at, n.end);
  };
  const out = (n: any): string => {
    if (n.type === "BinaryExpression" && /^[!=]==?$/.test(n.operator)) {
      const [lit, other] = str(n.right) !== undefined ? [n.right, n.left] : [n.left, n.right];
      const v = str(lit);
      if ((v === "T" || v === "F") && !(other.type === "UnaryExpression" && other.operator === "typeof")) return `${n.operator[0] === "!" ? "!" : ""}${help(v === "T" ? "isTrue" : "isFalse")}(${out(other)})`;
    }
    if (n.type === "CallExpression" || n.type === "NewExpression") {
      const c = n.callee;
      if (c.type === "Identifier" && /^nl(api|obj)[A-Z]/.test(c.name)) {
        const r = Object.hasOwn(API, c.name) ? API[c.name](args(n), n) : undefined;
        if (r !== undefined) return r;
        note(n, "todo", `${c.name} chưa có quy tắc chuyển sang 2.1, cần sửa tay.`);
      } else if (n.type === "CallExpression" && c.type === "MemberExpression" && !c.computed) {
        const r = method(n, c);
        if (r !== undefined) return r;
      }
    }
    return splice(n);
  };
  type Args = { (i: number): string | undefined; node: any[] };
  const args = (n: any): Args => {
    const a = ((i: number) => (none(n.arguments[i]) ? undefined : out(n.arguments[i]))) as Args;
    a.node = n.arguments;
    return a;
  };
  const wrap = (n: any) => (simple(n) ? out(n) : `(${out(n)})`);
  /** 1.0 đếm dòng từ 1, 2.1 từ 0 */
  const line0 = (n: any): string | undefined => {
    if (none(n)) return undefined;
    if (n.type === "Literal" && !isNaN(Number(n.value))) return String(Number(n.value) - 1);
    if (n.type === "BinaryExpression" && n.operator === "+" && n.right.type === "Literal" && n.right.value === 1) return out(n.left);
    return `${wrap(n)} - 1`;
  };
  const setVal = (n: any): string => {
    if (none(n)) return "''";
    if (str(n) === "T") return "true";
    if (str(n) === "F") return "false";
    if (n.type === "CallExpression" && n.callee.name === "nlapiDateToString") return out(n.arguments[0]); // setValue của field ngày nhận Date
    return out(n);
  };
  const no = (n: any) => (none(n) ? undefined : n.type === "Literal" ? (n.value === false ? "true" : undefined) : `!${wrap(n)}`);
  const enumOf = (n: any, map: Record<string, string>, base: string, upper = false): string | undefined => {
    if (none(n)) return undefined;
    const v = str(n);
    const k = v === undefined ? undefined : map[upper ? v.toUpperCase() : v.toLowerCase()];
    if (k) return `${base}.${k}`;
    note(n, "check", `Kiểu ${v ?? src.slice(n.start, n.end)}: 2.1 dùng ${base}.… thay cho chuỗi, kiểm tra lại giá trị.`);
    return out(n);
  };

  /** Thao tác trên bản ghi; dùng chung cho nlapiXxx (bản ghi hiện tại) và rec.xxx */
  const REC: Record<string, (r: string, a: Args, n: any) => string | undefined> = {
    getFieldValue: (r, a) => `${r}.getValue(${obj({ fieldId: a(0) })})`,
    getFieldText: (r, a) => `${r}.getText(${obj({ fieldId: a(0) })})`,
    getFieldValues: (r, a) => `${r}.getValue(${obj({ fieldId: a(0) })})`,
    setFieldValue: (r, a) => `${r}.setValue(${obj({ fieldId: a(0), value: setVal(a.node[1]), ignoreFieldChange: no(a.node[2]) })})`,
    setFieldText: (r, a) => `${r}.setText(${obj({ fieldId: a(0), text: a(1) ?? "''", ignoreFieldChange: no(a.node[2]) })})`,
    setFieldValues: (r, a) => `${r}.setValue(${obj({ fieldId: a(0), value: a(1) })})`,
    getLineItemCount: (r, a) => `${r}.getLineCount(${obj({ sublistId: a(0) })})`,
    getLineItemValue: (r, a) => `${r}.getSublistValue(${obj({ sublistId: a(0), fieldId: a(1), line: line0(a.node[2]) })})`,
    getLineItemText: (r, a) => `${r}.getSublistText(${obj({ sublistId: a(0), fieldId: a(1), line: line0(a.node[2]) })})`,
    setLineItemValue: (r, a) => `${r}.setSublistValue(${obj({ sublistId: a(0), fieldId: a(1), line: line0(a.node[2]), value: setVal(a.node[3]) })})`,
    findLineItemValue: (r, a) => `(${r}.findSublistLineWithValue(${obj({ sublistId: a(0), fieldId: a(1), value: a(2) })}) + 1 || -1)`,
    selectNewLineItem: (r, a) => `${r}.selectNewLine(${obj({ sublistId: a(0) })})`,
    selectLineItem: (r, a) => `${r}.selectLine(${obj({ sublistId: a(0), line: line0(a.node[1]) })})`,
    commitLineItem: (r, a) => `${r}.commitLine(${obj({ sublistId: a(0) })})`,
    cancelLineItem: (r, a) => `${r}.cancelLine(${obj({ sublistId: a(0) })})`,
    insertLineItem: (r, a) => `${r}.insertLine(${obj({ sublistId: a(0), line: line0(a.node[1]) })})`,
    removeLineItem: (r, a) => `${r}.removeLine(${obj({ sublistId: a(0), line: line0(a.node[1]) })})`,
    getCurrentLineItemIndex: (r, a) => `(${r}.getCurrentSublistIndex(${obj({ sublistId: a(0) })}) + 1)`,
    getCurrentLineItemValue: (r, a) => `${r}.getCurrentSublistValue(${obj({ sublistId: a(0), fieldId: a(1) })})`,
    getCurrentLineItemText: (r, a) => `${r}.getCurrentSublistText(${obj({ sublistId: a(0), fieldId: a(1) })})`,
    setCurrentLineItemValue: (r, a) => `${r}.setCurrentSublistValue(${obj({ sublistId: a(0), fieldId: a(1), value: setVal(a.node[2]), ignoreFieldChange: no(a.node[3]) })})`,
    setCurrentLineItemText: (r, a) => `${r}.setCurrentSublistText(${obj({ sublistId: a(0), fieldId: a(1), text: a(2) })})`,
  };
  const current = (n: any): string | undefined => {
    if (client) return `${mod("currentRecord")}.get()`;
    if (server) return (usesNew = true), newName;
    note(n, "todo", "Hàm này đọc bản ghi đang mở, nhưng loại script này không có bản ghi đang mở. Kiểm tra lại loại script.");
    return undefined;
  };
  const user = (p: string) => () => `${mod("runtime")}.getCurrentUser().${p}`;
  const script = () => `${mod("runtime")}.getCurrentScript()`;

  const API: Record<string, (a: Args, n: any) => string | undefined> = {
    nlapiGetNewRecord: (_, n) => current(n),
    nlapiGetOldRecord: () => (server ? ((usesOld = true), oldName) : undefined),
    nlapiGetRecordId: (_, n) => { const r = current(n); return r && `${r}.id`; },
    nlapiGetRecordType: (_, n) => { const r = current(n); return r && `${r}.type`; },
    nlapiGetField: (a, n) => { const r = current(n); return r && `${r}.getField(${obj({ fieldId: a(0) })})`; },
    nlapiGetLineItemField: (a, n) => { const r = current(n); return r && `${r}.getSublistField(${obj({ sublistId: a(0), fieldId: a(1), line: line0(a.node[2]) ?? "0" })})`; },
    nlapiDisableField: (a, n) => { const r = current(n); return r && n.stmt ? `${r}.getField(${obj({ fieldId: a(0) })}).isDisabled = ${a(1) ?? "true"}` : undefined; },

    nlapiLoadRecord: (a) => `${mod("record")}.load(${obj({ type: a(0), id: a(1), isDynamic: dynamic ? "true" : undefined })})`,
    nlapiCreateRecord: (a) => `${mod("record")}.create(${obj({ type: a(0), isDynamic: dynamic ? "true" : undefined, defaultValues: a(1) })})`,
    nlapiCopyRecord: (a) => `${mod("record")}.copy(${obj({ type: a(0), id: a(1), isDynamic: dynamic ? "true" : undefined })})`,
    nlapiTransformRecord: (a) => `${mod("record")}.transform(${obj({ fromType: a(0), fromId: a(1), toType: a(2), isDynamic: dynamic ? "true" : undefined, defaultValues: a(3) })})`,
    nlapiSubmitRecord: (a) => `${wrap(a.node[0])}.save(${obj({ enableSourcing: a(1) ?? "false", ignoreMandatoryFields: a(2) ?? "false" })})`,
    nlapiDeleteRecord: (a) => `${mod("record")}.delete(${obj({ type: a(0), id: a(1) })})`,
    nlapiSubmitField: (a) => {
      const [, , f, v] = a.node;
      const pairs = f?.type === "ArrayExpression" && v?.type === "ArrayExpression" && f.elements.length === v.elements.length;
      const key = (k: any) => (str(k) !== undefined && /^\w+$/.test(str(k)!) ? str(k)! : `[${out(k)}]`);
      const values = pairs ? `{ ${f.elements.map((k: any, i: number) => `${key(k)}: ${setVal(v.elements[i])}`).join(", ")} }` : str(f) !== undefined ? `{ ${key(f)}: ${setVal(v)} }` : `${help("toValues")}(${a(2)}, ${a(3)})`;
      return `${mod("record")}.submitFields(${obj({ type: a(0), id: a(1), values, options: `{ enableSourcing: ${a(4) ?? "false"} }` })})`;
    },
    nlapiAttachRecord: (a) => `${mod("record")}.attach({ record: { type: ${a(0)}, id: ${a(1)} }, to: { type: ${a(2)}, id: ${a(3)} } })`,
    nlapiDetachRecord: (a) => `${mod("record")}.detach({ record: { type: ${a(0)}, id: ${a(1)} }, from: { type: ${a(2)}, id: ${a(3)} } })`,

    nlapiSearchRecord: (a) => `${help("runSearch")}(${[a(0) ?? "null", a(1) ?? "null", a(2) ?? "null", a(3) ?? "null"].join(", ")})`,
    nlapiLookupField: (a) => `${help("lookup")}(${[a(0), a(1), a(2), a(3)].filter((x) => x !== undefined).join(", ")})`,
    nlapiLoadSearch: (a) => `${mod("search")}.load(${obj({ id: a(1) })})`,
    nlapiCreateSearch: (a) => `${mod("search")}.create(${obj({ type: a(0), filters: a(1), columns: a(2) })})`,
    nlobjSearchFilter: (a) => `${mod("search")}.createFilter(${obj({ name: a(0), join: a(1), operator: a(2), values: a(4) ? `[${a(3)}, ${a(4)}]` : a(3) })})`,
    nlobjSearchColumn: (a) => `${mod("search")}.createColumn(${obj({ name: a(0), join: a(1), summary: a(2) })})`,

    nlapiGetContext: () => mod("runtime"),
    nlapiGetUser: user("id"), nlapiGetRole: user("role"), nlapiGetDepartment: user("department"), nlapiGetLocation: user("location"), nlapiGetSubsidiary: user("subsidiary"),
    nlapiLogExecution: (a) => {
      const v = str(a.node[0])?.toLowerCase();
      const m = ["debug", "audit", "error", "emergency"].includes(v ?? "") ? `.${v}` : `[String(${a(0)}).toLowerCase()]`;
      return `${mod("log")}${m}(${obj({ title: a(1) ?? "''", details: a(2) ?? "''" })})`;
    },
    nlapiSendEmail: (a, n) => {
      if (a(6)) note(n, "check", "relatedRecords của email 2.1 dùng transactionId, entityId, activityId… thay cho transaction, entity, activity.");
      const list = (i: number) => (none(a.node[i]) ? undefined : a.node[i].type === "ArrayExpression" ? a(i) : `[].concat(${a(i)})`);
      return `${mod("email")}.send(${obj({ author: a(0), recipients: a(1), subject: a(2), body: a(3), cc: list(4), bcc: list(5), relatedRecords: a(6), attachments: list(7) })})`;
    },
    nlapiCreateError: (a) => `${mod("error")}.create(${obj({ name: a(0), message: a(1) ?? "''", notifyOff: a(2) })})`,
    nlapiDateToString: (a, n) => {
      if (a(1)) note(n, "check", "nlapiDateToString có tham số định dạng: đổi sang format.Type.DATETIME hoặc TIMEOFDAY nếu cần cả giờ.");
      return `${mod("format")}.format({ value: ${a(0)}, type: ${mod("format")}.Type.DATE })`;
    },
    nlapiStringToDate: (a) => `${help("toDate")}(${a(0)})`,
    nlapiAddDays: (a) => `${help("addDays")}(${a(0)}, ${a(1)})`,
    nlapiAddMonths: (a) => `${help("addMonths")}(${a(0)}, ${a(1)})`,
    nlapiFormatCurrency: (a) => `${mod("format")}.format({ value: ${a(0)}, type: ${mod("format")}.Type.CURRENCY })`,
    nlapiExchangeRate: (a) => `${mod("currency")}.exchangeRate(${obj({ source: a(0), target: a(1), date: a(2) })})`,
    nlapiEscapeXML: (a) => `${mod("xml")}.escape(${obj({ xmlText: a(0) })})`,
    nlapiStringToXML: (a) => `${mod("xml")}.Parser.fromString(${obj({ text: a(0) })})`,
    nlapiXMLToString: (a) => `${mod("xml")}.Parser.toString(${obj({ document: a(0) })})`,
    nlapiXMLToPDF: (a) => `${mod("render")}.xmlToPdf(${obj({ xmlString: a(0) })})`,
    nlapiLoadFile: (a) => `${mod("file")}.load(${obj({ id: a(0) })})`,
    nlapiCreateFile: (a) => `${mod("file")}.create(${obj({ name: a(0), fileType: enumOf(a.node[1], FILE_TYPE, `${mod("file")}.Type`, true), contents: a(2) })})`,
    nlapiSubmitFile: (a) => `${wrap(a.node[0])}.save()`,
    nlapiDeleteFile: (a) => `${mod("file")}.delete(${obj({ id: a(0) })})`,
    nlapiRequestURL: (a, n) => {
      note(n, "check", "N/https chỉ gọi được địa chỉ https. Địa chỉ http phải đổi sang module N/http.");
      if (!none(a.node[3])) note(n, "todo", "nlapiRequestURL có hàm callback: 2.1 dùng https.request.promise(…).then(…).");
      const m = str(a.node[4]);
      const method = m ? `'${m.toUpperCase()}'` : (a(4) ?? (none(a.node[1]) ? "'GET'" : "'POST'"));
      return `${mod("https")}.request(${obj({ method, url: a(0), body: a(1), headers: a(2) })})`;
    },
    nlapiResolveURL: (a) => {
      const k = str(a.node[0])?.toUpperCase();
      if (k === "SUITELET" || k === "RESTLET") return `${mod("url")}.resolveScript(${obj({ scriptId: a(1), deploymentId: a(2), returnExternalUrl: a(3) })})`;
      if (k === "RECORD") return `${mod("url")}.resolveRecord(${obj({ recordType: a(1), recordId: a(2), isEditMode: str(a.node[3]) === "EDIT" ? "true" : str(a.node[3]) === "VIEW" ? "false" : a(3) })})`;
      if (k === "TASKLINK") return `${mod("url")}.resolveTaskLink(${obj({ id: a(1) })})`;
      return undefined;
    },
    nlapiSetRedirectURL: (a) => {
      const k = str(a.node[0])?.toUpperCase();
      if (k === "SUITELET") return `${mod("redirect")}.toSuitelet(${obj({ scriptId: a(1), deploymentId: a(2), parameters: a(4) })})`;
      if (k === "RECORD") return `${mod("redirect")}.toRecord(${obj({ type: a(1), id: a(2), isEditMode: a(3), parameters: a(4) })})`;
      if (k === "TASKLINK") return `${mod("redirect")}.toTaskLink(${obj({ id: a(1) })})`;
      return undefined;
    },
    nlapiScheduleScript: (a, n) => {
      note(n, "check", "task.submit() trả mã task, không trả 'QUEUED' như nlapiScheduleScript. Xem lại chỗ so sánh kết quả.");
      return `${mod("task")}.create(${obj({ taskType: `${mod("task")}.TaskType.SCHEDULED_SCRIPT`, scriptId: a(0), deploymentId: a(1), params: a(2) })}).submit()`;
    },
    nlapiInitiateWorkflow: (a) => `${mod("workflow")}.initiate(${obj({ recordType: a(0), recordId: a(1), workflowId: a(2) })})`,
    nlapiTriggerWorkflow: (a) => `${mod("workflow")}.trigger(${obj({ recordType: a(0), recordId: a(1), workflowId: a(2), actionId: a(3) })})`,
    nlapiVoidTransaction: (a) => `${mod("transaction")}.void(${obj({ type: a(0), id: a(1) })})`,
    nlapiCreateForm: (a) => `${mod("serverWidget")}.createForm(${obj({ title: a(0), hideNavBar: a(1) })})`,
  };
  for (const [name, f] of Object.entries(REC))
    API["nlapi" + name[0].toUpperCase() + name.slice(1)] ??= (a, n) => {
      const r = current(n);
      return r && f(r, a, n);
    };

  /** Phương thức của các đối tượng nlobj… Tên trùng với đối tượng khác thì chỉ chuyển khi biết chắc loại. */
  function method(n: any, c: any): string | undefined {
    const m: string = c.property.name, k = kindOf(c.object), a = args(n), r = () => wrap(c.object);
    const set = (p: string, v: string) => {
      if (n.stmt) return `${r()}.${p} = ${v}`;
      note(n, "todo", `${m}(…) nằm trong biểu thức: 2.1 là phép gán .${p} = …, cần tách thành một dòng riêng.`);
      return undefined;
    };
    if (k === "request") {
      if (m === "getParameter") return str(a.node[0]) !== undefined && /^\w+$/.test(str(a.node[0])!) ? `${r()}.parameters.${str(a.node[0])}` : `${r()}.parameters[${a(0)}]`;
      if (m === "getAllParameters") return `${r()}.parameters`;
      if (m === "getMethod") return `${r()}.method`;
      if (m === "getBody") return `${r()}.body`;
      if (m === "getLineItemCount") return `${r()}.getLineCount(${obj({ group: a(0) })})`;
      if (m === "getLineItemValue") return `${r()}.getSublistValue(${obj({ group: a(0), name: a(1), line: line0(a.node[2]) })})`;
      return undefined;
    }
    if (k === "response") {
      if (m === "write") return `${r()}.write(${obj({ output: a(0) })})`;
      if (m === "writeLine") return `${r()}.writeLine(${obj({ output: a(0) })})`;
      if (m === "writePage") return `${r()}.writePage(${obj({ pageObject: a(0) })})`;
      if (m === "setHeader" || m === "addHeader") return `${r()}.${m}(${obj({ name: a(0), value: a(1) })})`;
      if (m === "getBody") return undefined;
      note(n, "todo", `response.${m} chưa có quy tắc chuyển, cần sửa tay.`);
      return undefined;
    }
    if (k === "context") {
      if (m === "getSetting") return `${script()}.getParameter(${obj({ name: a(1) })})`;
      if (m === "getRemainingUsage") return `${script()}.getRemainingUsage()`;
      if (m === "getExecutionContext") return `${mod("runtime")}.executionContext`;
      if (m === "getEnvironment") return `${mod("runtime")}.envType`;
      if (m === "getCompany") return `${mod("runtime")}.accountId`;
      if (m === "getScriptId") return `${script()}.id`;
      if (m === "getDeploymentId") return `${script()}.deploymentId`;
      if (m === "setPercentComplete") return n.stmt ? `${script()}.percentComplete = ${a(0)}` : undefined;
      if (Object.hasOwn(CONTEXT_USER, m)) return `${mod("runtime")}.getCurrentUser().${CONTEXT_USER[m]}`;
      note(n, "todo", `nlobjContext.${m} chưa có quy tắc chuyển, cần sửa tay.`);
      return undefined;
    }
    if (k === "form") {
      const w = mod("serverWidget");
      if (m === "addField") return `${r()}.addField(${obj({ id: a(0), type: enumOf(a.node[1], FIELD_TYPE, `${w}.FieldType`), label: a(2), source: a(3), container: a(4) })})`;
      if (m === "addSubList") return `${r()}.addSublist(${obj({ id: a(0), type: enumOf(a.node[1], { list: "LIST", editor: "EDITOR", inlineeditor: "INLINEEDITOR", staticlist: "STATICLIST" }, `${w}.SublistType`), label: a(2), tab: a(3) })})`;
      if (m === "addSubmitButton") return `${r()}.addSubmitButton(${obj({ label: a(0) })})`;
      if (m === "addResetButton") return `${r()}.addResetButton(${obj({ label: a(0) })})`;
      if (m === "addButton") return `${r()}.addButton(${obj({ id: a(0), label: a(1), functionName: a(2) })})`;
      if (m === "addFieldGroup") return `${r()}.addFieldGroup(${obj({ id: a(0), label: a(1), tab: a(2) })})`;
      if (m === "addTab" || m === "addSubTab") return `${r()}.${m === "addTab" ? "addTab" : "addSubtab"}(${obj({ id: a(0), label: a(1), tab: a(2) })})`;
      if (m === "getField") return `${r()}.getField(${obj({ id: a(0) })})`;
      if (m === "getSubList") return `${r()}.getSublist(${obj({ id: a(0) })})`;
      if (m === "removeButton") return `${r()}.removeButton(${obj({ id: a(0) })})`;
      if (m === "setTitle") return set("title", a(0) ?? "''");
      if (m === "setScript") {
        note(n, "todo", "form.setScript nhận script ID; 2.1 cần đường dẫn file: form.clientScriptModulePath = './ten_file_cl.js'.");
        return undefined;
      }
      note(n, "todo", `nlobjForm.${m} chưa có quy tắc chuyển, cần sửa tay.`);
      return undefined;
    }
    if (k === "sublist") {
      if (m === "addField") return `${r()}.addField(${obj({ id: a(0), type: enumOf(a.node[1], FIELD_TYPE, `${mod("serverWidget")}.FieldType`), label: a(2), source: a(3) })})`;
      if (m === "setLineItemValue") return `${r()}.setSublistValue(${obj({ id: a(0), line: line0(a.node[1]), value: a(2) })})`;
      if (m === "addMarkAllButtons") return `${r()}.addMarkAllButtons()`;
      if (m === "addButton") return `${r()}.addButton(${obj({ id: a(0), label: a(1), functionName: a(2) })})`;
      note(n, "todo", m === "setLineItemValues" ? "setLineItemValues không còn trong 2.1: duyệt từng kết quả rồi gọi setSublistValue." : `nlobjSubList.${m} chưa có quy tắc chuyển, cần sửa tay.`);
      return undefined;
    }
    if (k === "field") {
      if (m === "setMandatory") return set("isMandatory", a(0) ?? "true");
      if (m === "setDefaultValue") return set("defaultValue", a(0) ?? "''");
      if (m === "setLabel") return set("label", a(0) ?? "''");
      if (m === "setMaxLength") return set("maxLength", a(0) ?? "0");
      if (m === "setDisabled") return set("isDisabled", a(0) ?? "true");
      if (m === "setDisplayType") return `${r()}.updateDisplayType(${obj({ displayType: enumOf(a.node[0], { hidden: "HIDDEN", inline: "INLINE", disabled: "DISABLED", normal: "NORMAL", readonly: "READONLY", entry: "ENTRY" }, `${mod("serverWidget")}.FieldDisplayType`) })})`;
      if (m === "addSelectOption") return `${r()}.addSelectOption(${obj({ value: a(0), text: a(1), isSelected: a(2) })})`;
      if (m === "setHelpText") return `${r()}.setHelpText(${obj({ help: a(0) })})`;
      if (/^(getLabel|getName|getType)$/.test(m)) return `${r()}.${{ getLabel: "label", getName: "id", getType: "type" }[m]}`;
      note(n, "todo", `nlobjField.${m} chưa có quy tắc chuyển, cần sửa tay.`);
      return undefined;
    }
    if (k === "file") {
      if (m === "getValue") return `${r()}.getContents()`;
      if (m === "setFolder") return set("folder", a(0) ?? "null");
      if (m === "setName") return set("name", a(0) ?? "''");
      const p = ({ getName: "name", getId: "id", getURL: "url", getSize: "size", getType: "fileType", getFolder: "folder" } as Record<string, string>)[m];
      return p && `${r()}.${p}`;
    }
    if (k === "http") return m === "getBody" ? `${r()}.body` : m === "getCode" ? `${r()}.code` : m === "getHeader" ? `${r()}.headers[${a(0)}]` : undefined;
    if (k === "search") {
      if (m === "runSearch") return `${r()}.run()`;
      if (m === "addFilter" || m === "addColumn") return set(m === "addFilter" ? "filters" : "columns", `${r()}.${m === "addFilter" ? "filters" : "columns"}.concat(${a(0)})`);
    }
    if (m === "getResults" && a.node.length === 2) return `${r()}.getRange(${obj({ start: a(0), end: a(1) })})`;
    if (m === "forEachResult") return `${r()}.each(${a(0)})`;
    if (m === "setSort" && c.object.type === "NewExpression" && c.object.callee.name === "nlobjSearchColumn") {
      const x = args(c.object), desc = a.node[0]?.value === true;
      if (none(a.node[0]) || typeof a.node[0].value === "boolean") return `${mod("search")}.createColumn(${obj({ name: x(0), join: x(1), summary: x(2), sort: `${mod("search")}.Sort.${desc ? "DESC" : "ASC"}` })})`;
    }
    if (m === "setSort" && (k === "column" || a.node.length <= 1)) {
      const s = `${mod("search")}.Sort`;
      const desc = a.node[0];
      return set("sort", none(desc) || desc.value === false ? `${s}.ASC` : desc.value === true ? `${s}.DESC` : `${wrap(desc)} ? ${s}.DESC : ${s}.ASC`);
    }
    if ((m === "getValue" || m === "getText") && (k === "result" || (!k && searches && a.node.length))) {
      if (!k) note(n, "check", `Hiểu “${src.slice(c.object.start, c.object.end).slice(0, 40)}” là một dòng kết quả tìm kiếm khi chuyển ${m}(…).`);
      const [f, join, sum] = a.node;
      if (kindOf(f) === "column" || (f?.type !== "Literal" && none(join) && none(sum))) return `${r()}.${m}(${a(0)})`;
      return `${r()}.${m}(${obj({ name: a(0), join: a(1), summary: a(2) })})`;
    }
    if (m === "getAllColumns" && k === "result") return `${r()}.columns`;
    if (m === "getId" && !a.node.length) {
      if (k === "record" || k === "result") return `${r()}.id`;
      note(n, "check", `Chưa chắc “${src.slice(c.object.start, c.object.end).slice(0, 40)}” là gì. Nếu là bản ghi hoặc kết quả tìm kiếm, đổi .getId() thành .id`);
      return undefined;
    }
    if (m === "getRecordType" && !a.node.length) return k === "result" ? `${r()}.recordType` : k === "record" ? `${r()}.type` : undefined;
    if (m === "getCode" && !a.node.length && !k) return undefined;
    if (Object.hasOwn(REC, m)) return REC[m](r(), a, n);
    return undefined;
  }

  // Lời gọi đứng một mình thành câu lệnh thì mới đổi được thành phép gán
  full(ast, (n: any) => {
    if (n.type === "ExpressionStatement") n.expression.stmt = true;
  });
  const body = splice(ast);

  /* Biến gán mà không khai báo: 1.0 tự thành biến toàn cục, 2.1 báo lỗi */
  const declared = new Set<string>();
  const names = (p: any): string[] => (p?.type === "Identifier" ? [p.name] : []);
  full(ast, (n: any) => {
    if (n.type === "VariableDeclarator") names(n.id).forEach((x) => declared.add(x));
    if (/Function/.test(n.type)) [n.id, ...n.params].flatMap(names).forEach((x) => declared.add(x));
    if (n.type === "CatchClause") names(n.param).forEach((x) => declared.add(x));
  });
  const loose = new Set<string>();
  full(ast, (n: any) => {
    if (n.type === "AssignmentExpression" || /^For(In|Of)/.test(n.type)) names(n.left).filter((x) => !declared.has(x)).forEach((x) => loose.add(x));
  });
  const outside = new Set<string>();
  full(ast, (n: any) => void (n.type === "CallExpression" && n.callee.type === "Identifier" && !declared.has(n.callee.name) && !loose.has(n.callee.name) && !/^nl(api|obj)/.test(n.callee.name) && !(n.callee.name in globalThis) && !/^(alert|confirm|prompt|jQuery|\$|require|define)$/.test(n.callee.name) && outside.add(n.callee.name)));
  if (outside.size) notes.push({ line: 1, level: "todo", text: `Không thấy các hàm này trong file: ${[...outside].join(", ")}. Có thể nằm ở Library Script File; chuyển file đó thành module rồi nạp bằng define.` });
  if (/\bnlapi(YieldScript|SetRecoveryPoint)\b/.test(src)) notes.push({ line: 1, level: "todo", text: "2.1 không có yield / recovery point. Script chạy lâu nên chuyển thành Map/Reduce." });
  if (type !== "Restlet" && !Object.keys(entries).length) notes.push({ line: 1, level: "todo", text: "Chưa biết hàm nào là entry point. Chọn hàm tương ứng rồi chuyển lại." });
  notes.push({ line: 1, level: "check", text: "getValue của 2.1 trả đúng kiểu: ngày là Date, checkbox là true/false, số là number. Xem lại chỗ code cũ ghép chuỗi hoặc cắt chuỗi từ giá trị field." });

  const hook = (entry: string, fn: string) => {
    const call = HOOKS[type].find(([e]) => e === entry)![2].replace("LINE", "context.line === undefined ? undefined : context.line + 1");
    if (type === "Restlet") return `${entry}: (input) => ${fn}(input)`;
    const prep = [usesNew && `${newName} = context.newRecord;`, usesOld && `${oldName} = context.oldRecord;`].filter(Boolean).join("\n");
    return `${entry}: (context) => {\n${prep ? prep + "\n" : ""}${entry === "onRequest" || !/^(validate|save|onAction)/.test(entry) ? "" : "return "}${fn}(${call});\n}`;
  };
  const hooks = Object.entries(entries).map(([e, f]) => hook(e, f));
  const helperText = [...helpers].map(([n, alias]) => HELPERS[n].text(mod).replace(`const ${n} =`, `const ${alias} =`)); // chạy trước khi đọc danh sách module
  const order = [...mods].sort(([a], [b]) => a.localeCompare(b));
  const title = (want.name ?? "").replace(/\*\//g, "").slice(0, 120);
  const code = [
    `/**\n * ${title ? title + ": c" : "C"}huyển từ SuiteScript 1.0 sang 2.1\n *\n * @NApiVersion 2.1\n * @NScriptType ${type}\n * @NModuleScope SameAccount\n */`,
    `define([${order.map(([m]) => `'${MODULE_PATH[m] ?? "N/" + m}'`).join(", ")}], (${order.map(([, a]) => a).join(", ")}) => {`,
    usesNew || usesOld ? `// Bản ghi của lần chạy này, entry point gán trước khi gọi hàm\nlet ${[usesNew && newName, usesOld && oldName].filter(Boolean).join(", ")};\n` : "",
    loose.size ? `// Code cũ dùng các biến này mà không khai báo\nlet ${[...loose].join(", ")};\n` : "",
    helperText.length ? helperText.join("\n\n") + "\n" : "",
    body.trim(),
    `\nreturn {\n${hooks.join(",\n")}\n};\n});\n`,
  ].filter(Boolean).join("\n");
  return { code, notes: notes.sort((a, b) => Number(b.level === "todo") - Number(a.level === "todo") || a.line - b.line), type, functions, entries };
}

/** 2.0 → 2.1: cú pháp giữ nguyên được, đổi thẻ phiên bản và nêu các điểm khác nhau khi chạy */
export function convert20(src: string, type: string): Converted {
  read(src);
  const notes: Note[] = [];
  let code = /@NApiVersion\s+[\w.]+/i.test(src) ? src.replace(/@NApiVersion\s+[\w.]+/i, "@NApiVersion 2.1") : `/**\n * @NApiVersion 2.1${type ? `\n * @NScriptType ${type}` : ""}\n */\n${src}`;
  if (!/@NModuleScope/i.test(code)) code = code.replace(/(@NApiVersion 2\.1)/, "$1\n * @NModuleScope SameAccount");
  src.split("\n").forEach((l, i) => {
    if (/\bnl(api|obj)[A-Z]/.test(l)) notes.push({ line: i + 1, level: "todo", text: "Còn gọi hàm của SuiteScript 1.0 trong file 2.x." });
    if (/\btoLocale(Date|Time)?String\b/.test(l)) notes.push({ line: i + 1, level: "check", text: "toLocaleString có thể ra định dạng khác giữa 2.0 và 2.1. Dùng N/format cho chắc." });
    if (/new Date\(\s*['"]/.test(l)) notes.push({ line: i + 1, level: "check", text: "Đọc ngày từ chuỗi có thể khác giữa 2.0 và 2.1. Dùng format.parse." });
    if (/\be(rr(or)?)?\s+instanceof\b/.test(l) || /JSON\.stringify\(\s*e(rr(or)?)?\s*\)/.test(l)) notes.push({ line: i + 1, level: "check", text: "Đối tượng lỗi của 2.1 khác 2.0. Đọc e.name và e.message thay vì cả object." });
  });
  notes.push({ line: 1, level: "check", text: "File thư viện mà script này nạp cũng nên chạy được ở 2.1. Thử lại trên Sandbox trước khi thay file." });
  return { code, notes, type, functions: [], entries: {} };
}

/* ───── Chú thích giải thích code 2.x ───── */
const EXPLAIN: Record<string, [text: string, units?: number]> = {
  "record.load": ["mở bản ghi để đọc và sửa", 10], "record.create": ["tạo bản ghi mới trong bộ nhớ, chưa lưu", 10], "record.copy": ["tạo bản sao của một bản ghi", 10],
  "record.transform": ["tạo chứng từ kế tiếp từ chứng từ có sẵn (ví dụ đơn hàng → phiếu xuất)", 10], "record.delete": ["xóa bản ghi khỏi NetSuite", 20], "record.submitFields": ["ghi vài field mà không cần mở cả bản ghi", 10],
  "record.attach": ["gắn bản ghi này vào bản ghi khác"], "search.create": ["tạo tìm kiếm bằng code"], "search.load": ["mở một Saved Search có sẵn", 5], "search.lookupFields": ["đọc nhanh vài field, không mở cả bản ghi", 1],
  "search.createColumn": ["cột cần lấy trong kết quả tìm kiếm"], "search.createFilter": ["điều kiện lọc của tìm kiếm"], "query.runSuiteQL": ["chạy câu truy vấn SuiteQL", 10],
  "runtime.getCurrentScript": ["thông tin của lần chạy này: tham số, governance còn lại"], "runtime.getCurrentUser": ["người đang chạy script"],
  "email.send": ["gửi email", 20], "https.request": ["gọi hệ thống bên ngoài", 10], "https.get": ["gọi hệ thống bên ngoài để lấy dữ liệu", 10], "https.post": ["gửi dữ liệu sang hệ thống bên ngoài", 10],
  "file.load": ["mở file trong File Cabinet", 10], "file.create": ["tạo file trong bộ nhớ, chưa lưu"], "task.create": ["giao việc cho script chạy nền; submit chỉ có nghĩa là đã nhận, chưa phải đã xong"],
  "format.format": ["đổi giá trị thành chuỗi theo định dạng của NetSuite"], "format.parse": ["đổi chuỗi thành ngày hoặc số"], "error.create": ["tạo lỗi có mã riêng để dễ tìm trong log"],
  "url.resolveScript": ["lấy địa chỉ của Suitelet hoặc RESTlet"], "url.resolveRecord": ["lấy địa chỉ trang của bản ghi"], "redirect.toSuitelet": ["chuyển người dùng sang Suitelet"], "redirect.toRecord": ["chuyển người dùng sang trang bản ghi"],
  "serverWidget.createForm": ["tạo màn hình"], "render.xmlToPdf": ["tạo file PDF từ XML", 10], "dialog.confirm": ["hỏi người dùng OK hay Cancel; kết quả trả về sau, trong then"], "dialog.alert": ["hiện thông báo cho người dùng"],
  ".save": ["lưu vào NetSuite", 20], ".getSublistValue": ["đọc một ô trong bảng con; dòng đếm từ 0"], ".setSublistValue": ["ghi một ô trong bảng con; dòng đếm từ 0"], ".getLineCount": ["đếm số dòng của bảng con"],
  ".selectNewLine": ["bắt đầu thêm một dòng mới"], ".commitLine": ["chốt dòng đang nhập; quên bước này thì dòng không được lưu"], ".submitFields": ["ghi vài field"], ".getRange": ["lấy một đoạn kết quả, tối đa 1000 dòng", 10], ".each": ["duyệt từng kết quả; trả true để đi tiếp, tối đa 4000 dòng", 10],
  ".addField": ["thêm ô nhập hoặc cột"], ".addSublist": ["thêm bảng vào màn hình"], ".addSubmitButton": ["thêm nút gửi form"], ".writePage": ["trả màn hình về cho trình duyệt"], ".getParameter": ["đọc tham số đặt ở Script Deployment"], ".getRemainingUsage": ["số governance unit còn lại"],
  runSearch: ["chạy tìm kiếm, trả tối đa 1000 dòng hoặc null", 10], lookup: ["đọc nhanh vài field của một bản ghi", 1],
};
const lower = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Thêm chú thích tiếng Việt theo quy tắc: mỗi hàm một dòng tóm tắt, mỗi lời gọi quan trọng một dòng (lần đầu trong hàm) */
export function annotate(src: string): { code: string; count: number } {
  const ast = read(src);
  const alias = new Map<string, string>();
  let returned: any = null, main: any = null;
  full(ast, (n: any) => {
    if (n.type !== "CallExpression" || !["define", "require"].includes(n.callee.name)) return;
    const deps = n.arguments.find((x: any) => x.type === "ArrayExpression"), fn = n.arguments.find((x: any) => /Function/.test(x.type));
    if (!fn) return;
    main = fn;
    deps?.elements.forEach((d: any, i: number) => fn.params[i]?.name && alias.set(fn.params[i].name, String(str(d)).split("/").pop()!));
    returned = fn.body.body?.findLast?.((s: any) => s.type === "ReturnStatement")?.argument;
  });
  const type = detect(src).type as keyof typeof TYPES;
  const when = (TYPES as any)[type]?.entries as Record<string, { when: string }> | undefined;
  const entryOf = new Map<string, string>();
  for (const p of returned?.properties ?? []) {
    const k = p.key?.name ?? p.key?.value;
    if (p.value?.type === "Identifier") entryOf.set(p.value.name, k);
    else if (p.value?.type) full(p.value, (n: any) => void (n.type === "CallExpression" && n.callee.type === "Identifier" && !entryOf.has(n.callee.name) && entryOf.set(n.callee.name, k)));
  }
  const keyOf = (n: any): string | undefined => {
    if (n.callee.type === "Identifier") return Object.hasOwn(EXPLAIN, n.callee.name) ? n.callee.name : undefined;
    if (n.callee.type !== "MemberExpression" || n.callee.computed) return undefined;
    const o = n.callee.object, m = n.callee.property.name;
    if (o.type === "Identifier" && alias.has(o.name)) return Object.hasOwn(EXPLAIN, `${alias.get(o.name)}.${m}`) ? `${alias.get(o.name)}.${m}` : undefined;
    return Object.hasOwn(EXPLAIN, "." + m) ? "." + m : undefined;
  };
  const lineStart = (at: number) => src.lastIndexOf("\n", at - 1) + 1;
  const add = new Map<number, string[]>();
  const put = (n: any, text: string, head = false) => {
    const at = lineStart(n.start), indent = src.slice(at, n.start);
    if (indent.trim()) return; // câu lệnh không đứng đầu dòng
    const above = src.slice(lineStart(at - 1), at);
    if (/\*\/\s*$/.test(above) || (!head && /\/\/.*\s*$/.test(above))) return; // đã có chú thích ngay phía trên
    const list = add.get(at) ?? [];
    if (list.length && !head) list[0] += `; ${text[0].toLowerCase()}${text.slice(1)}`;
    else list.unshift(`${indent}// ${text}`);
    add.set(at, list);
  };
  const seen = new Map<any, Set<string>>(), uses = new Map<any, string[]>();
  const isFn = (n: any) => /Function/.test(n.type);
  const isStmt = (n: any) => /Statement$|Declaration$/.test(n.type) && n.type !== "BlockStatement";
  fullAncestor(ast, (n: any, _: unknown, up: any[]) => {
    if (n.type !== "CallExpression") return;
    const key = keyOf(n);
    if (!key) return;
    if (up.some((x) => x.type === "VariableDeclarator" && Object.hasOwn(HELPERS, x.id.name))) return; // hàm phụ đã có lời giải thích riêng
    const fnAt = up.findLastIndex(isFn), fn = up[fnAt] ?? ast;
    (uses.get(fn) ?? uses.set(fn, []).get(fn)!).push(EXPLAIN[key][0].split(/[;(,]/)[0].trim());
    const [text, units] = EXPLAIN[key];
    const loop = up.slice(fnAt + 1, -1).some((x) => /^(For|While|DoWhile)/.test(x.type));
    const done = seen.get(fn) ?? seen.set(fn, new Set()).get(fn)!;
    if (done.has(key)) return;
    done.add(key);
    const stmt = up.slice(0, -1).findLast(isStmt);
    if (stmt && stmt !== main) put(stmt, `${lower(text)}${loop && units ? `. LƯU Ý: nằm trong vòng lặp, mỗi lần tốn khoảng ${units} units` : ""}`);
  });
  const heads: [any, string][] = [];
  full(ast, (n: any) => {
    const [name, fn, at] =
      n.type === "FunctionDeclaration" ? [n.id?.name, n, n] : n.type === "VariableDeclaration" && n.declarations.length === 1 && n.declarations[0].init && isFn(n.declarations[0].init) ? [n.declarations[0].id.name, n.declarations[0].init, n] : [];
    if (!name) return;
    const entry = entryOf.get(name), what = [...new Set(uses.get(fn) ?? [])].slice(0, 5).join(", ");
    const head = entry && when?.[entry] ? `Entry point ${entry}: ${when[entry].when.replace(/^./, (c) => c.toLowerCase()).replace(/\.$/, "")}` : entry ? `Gọi từ ${entry}` : what ? `Hàm ${name}` : "";
    if (head) heads.push([at, `${head}${what ? `. Việc chính: ${what}` : ""}`]);
  });
  for (const [at, text] of heads) {
    put(at, text, true);
  }
  let code = "", last = 0;
  for (const [at, lines] of [...add].sort(([a], [b]) => a - b)) {
    code += src.slice(last, at) + lines.join("\n") + "\n";
    last = at;
  }
  return { code: code + src.slice(last), count: [...add.values()].flat().length };
}
