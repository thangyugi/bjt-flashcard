import "server-only";
import { parse, type Node } from "acorn";
import { ancestor, simple } from "acorn-walk";
import { TYPES } from "../data";
import type { Config, Files, Problem, Report, Script } from "./types";
import { guide } from "./guide";

/* eslint-disable @typescript-eslint/no-explicit-any -- cây cú pháp ESTree của acorn không có kiểu chi tiết */

const CLIENT_ONLY = ["N/currentRecord", "N/ui/dialog"];
const SERVER_ONLY = ["N/ui/serverWidget", "N/task", "N/cache", "N/file", "N/render", "N/redirect", "N/sftp", "N/workflow", "N/plugin", "N/config", "N/certificateControl", "N/keyControl"];
const TYPE_NAMES = Object.keys(TYPES);
/** Tên đúng của @NScriptType, không phân biệt hoa thường */
const typeOf = (src: string) => {
  const raw = /@NScriptType\s+(\w+)/.exec(src)?.[1];
  return raw && (TYPE_NAMES.find((t) => t.toLowerCase() === raw.toLowerCase()) ?? raw);
};
const ENTRY_NAMES: Record<string, string[]> = Object.fromEntries(Object.entries(TYPES as Record<string, { entries: object }>).map(([k, t]) => [k, Object.keys(t.entries)]));
const SUFFIX: Record<string, string> = { Suitelet: "sl", ClientScript: "cl", MapReduceScript: "mr", UserEventScript: "ue", ScheduledScript: "ss", Restlet: "rl" };

const str = (n: any): string | null => (n?.type === "Literal" && typeof n.value === "string" ? n.value : n?.type === "TemplateLiteral" && n.quasis.length === 1 ? n.quasis[0].value.cooked : null);
const prop = (obj: any, name: string) => (obj?.type === "ObjectExpression" ? obj.properties.find((p: any) => p.type === "Property" && (p.key.name ?? p.key.value) === name)?.value : undefined);
const method = (n: any): string => (n.callee?.type === "MemberExpression" && !n.callee.computed ? n.callee.property.name : "");

/** Đọc toàn bộ file .js trong src/: tìm lỗi thường gặp, lỗi lệch tên giữa các file, và rút ra các bước làm trên NetSuite */
export function scan(files: Files, config: Config): Report {
  const problems: Problem[] = [];
  const scripts: Script[] = [];
  const info = new Map<string, { attach: { path: string; line: number }[]; tasks: any[]; buttons: { name: string; line: number }[]; returned: string[] }>();
  const names = Object.keys(files).filter((f) => f.startsWith("src/") && f.endsWith(".js")).sort();

  for (const [file, src] of Object.entries(files)) {
    if (!file.endsWith(".json")) continue;
    try {
      JSON.parse(src);
    } catch {
      let line = 1;
      try {
        parse(`(${src})`, { ecmaVersion: 2023, locations: true }); // chỉ để biết dòng sai
      } catch (e: any) {
        line = e.loc?.line ?? 1;
      }
      problems.push({ file, line, level: "error", text: "Sai cú pháp JSON", help: "Thường do thiếu hoặc thừa dấu phẩy, hoặc tên không nằm trong nháy kép." });
    }
  }

  for (const file of names) {
    const src = files[file];
    const add = (line: number, level: Problem["level"], text: string, help: string) => problems.push({ file, line, level, text, help });
    let ast: Node, bare = src; // bare: code đã bỏ chú thích, giữ nguyên vị trí
    try {
      ast = parse(src, { ecmaVersion: 2023, sourceType: "script", locations: true, onComment: (_, text, from, to) => (bare = bare.slice(0, from) + src.slice(from, to).replace(/[^\n]/g, " ") + bare.slice(to)) });
    } catch (e: any) {
      add(e.loc?.line ?? 1, "error", "Sai cú pháp: " + String(e.message).replace(/ \(\d+:\d+\)$/, ""), "Sửa lỗi này trước; các kiểm tra khác chỉ chạy khi file đọc được.");
      continue;
    }
    const line = (n: any): number => n.loc.start.line;
    const type = typeOf(src);
    const attach: { path: string; line: number }[] = [], tasks: any[] = [], buttons: { name: string; line: number }[] = [];
    const params = new Set<string>();
    let define: any = null;

    if (/\bnlapi[A-Z]/.test(bare)) add(src.slice(0, bare.search(/\bnlapi[A-Z]/)).split("\n").length, "error", "Đang dùng SuiteScript 1.0 (nlapi…)", "SuiteScript 2.1 không có các hàm này. Dùng module N/record, N/search…");
    if (type && !/@NApiVersion\s+2/.test(src)) add(1, "error", "Thiếu @NApiVersion 2.1", "Thêm dòng @NApiVersion 2.1 vào khối chú thích đầu file, nếu không NetSuite không nhận file này là script.");

    simple(ast, {
      CallExpression(n: any) {
        if (n.callee.name === "define" && !define) define = n;
        const m = method(n), arg = n.arguments[0];
        if (m === "getParameter") {
          const name = str(prop(arg, "name"));
          if (name) params.add(name);
        }
        if (m === "create" && prop(arg, "taskType")) tasks.push({ node: arg, line: line(n) });
        if (m === "addButton") {
          const name = str(prop(arg, "functionName"));
          if (name) buttons.push({ name: name.replace(/\(.*$/, ""), line: line(n) });
        }
        if (m === "getRange") {
          const start = prop(arg, "start")?.value, end = prop(arg, "end")?.value;
          if (typeof start === "number" && typeof end === "number" && end - start > 1000) add(line(n), "error", "getRange lấy quá 1.000 dòng", "NetSuite giới hạn 1.000 dòng mỗi lần. Dùng runPaged() hoặc Map/Reduce.");
        }
      },
      AssignmentExpression(n: any) {
        if (n.left.type === "MemberExpression" && n.left.property.name === "clientScriptModulePath") {
          const p = str(n.right);
          if (p) attach.push({ path: p, line: line(n) });
        }
      },
    });
    // Tên tham số thường nằm trong biến hoặc hàm rút gọn: lấy thêm mọi chuỗi custscript_
    for (const m of src.matchAll(/custscript_\w+/g)) if (type !== "Suitelet" || src.slice(0, m.index).lastIndexOf("getParameter") > src.slice(0, m.index).lastIndexOf("create(")) params.add(m[0]);

    if (!define) {
      if (type) add(1, "error", "Không thấy define([...], …)", "Mọi script 2.1 phải nằm trong define(['N/…'], (…) => { … return { … }; });");
      continue;
    }
    const depsNode = define.arguments.find((a: any) => a.type === "ArrayExpression");
    const fn = define.arguments.find((a: any) => /Function/.test(a.type));
    const deps: string[] = (depsNode?.elements ?? []).map(str).filter(Boolean);
    if (fn && depsNode && fn.params.length !== deps.length)
      add(line(depsNode), fn.params.length > deps.length ? "error" : "warning", `define khai báo ${deps.length} module nhưng hàm nhận ${fn.params.length} tham số`, "Thứ tự và số lượng phải khớp từng cặp. Lệch một vị trí là mọi module phía sau đều sai.");
    else
      deps.forEach((d, i) => {
        const p = fn?.params[i];
        const want = d.split("/").pop()!;
        if (p?.type === "Identifier" && d.startsWith("N/") && p.name.toLowerCase() !== want.toLowerCase() && deps.some((x) => x.split("/").pop()!.toLowerCase() === p.name.toLowerCase()))
          add(line(p), "error", `Tham số “${p.name}” đang nhận module ${d}`, "Thứ tự tham số không khớp thứ tự trong danh sách define.");
        if (p?.type === "Identifier" && !new RegExp(`(?<![\\w$.'"/])${p.name.replace(/\$/g, "\\$")}(?![\\w$])`).test(src.slice(fn.body.start, fn.body.end))) add(line(p), "warning", `Khai báo ${d} nhưng không dùng`, "Bỏ khỏi define cho gọn (bỏ cả hai chỗ: danh sách và tham số).");
      });

    const isClient = type === "ClientScript";
    for (const d of deps) {
      if (isClient && SERVER_ONLY.includes(d)) add(line(depsNode), "error", `${d} chỉ chạy trên server`, "Client Script chạy trong trình duyệt nên không dùng được module này. Chuyển phần đó sang Suitelet hoặc RESTlet.");
      if (type && !isClient && CLIENT_ONLY.includes(d)) add(line(depsNode), "error", `${d} chỉ chạy trong trình duyệt`, "Script này chạy trên server. Popup và currentRecord phải nằm trong Client Script.");
      if (d.startsWith(".")) {
        const target = resolve(file, d);
        if (!(target in files)) add(line(depsNode), "error", `Không có file ${target}`, "Đường dẫn ./ tính từ thư mục của file đang mở.");
      }
    }

    // Object trả về ở cuối define
    const last = fn?.body.type === "BlockStatement" ? [...fn.body.body].reverse().find((s: any) => s.type === "ReturnStatement")?.argument : fn?.body;
    const returned: string[] = last?.type === "ObjectExpression" ? last.properties.map((p: any) => p.key?.name ?? p.key?.value).filter(Boolean) : [];
    if (type && ENTRY_NAMES[type]) {
      const entries = returned.filter((r) => ENTRY_NAMES[type].includes(r));
      if (!entries.length) add(last ? line(last) : line(define), "error", `Không trả về entry point nào của ${type}`, `Cuối define cần return { … } có ít nhất một trong: ${ENTRY_NAMES[type].join(", ")}.`);
      if (type === "MapReduceScript") {
        if (!entries.includes("getInputData")) add(line(define), "error", "Map/Reduce thiếu getInputData", "Bắt buộc phải có, để cho biết cần xử lý dữ liệu nào.");
        if (!entries.includes("map") && !entries.includes("reduce")) add(line(define), "error", "Map/Reduce cần map hoặc reduce", "Phải có ít nhất một trong hai.");
        if (!entries.includes("summarize")) add(line(define), "warning", "Map/Reduce chưa có summarize", "Lỗi trong map / reduce không tự hiện ra. Thêm summarize để ghi các lỗi vào log.");
      }
      const base = file.split("/").pop()!.replace(/\.js$/, "");
      const id = base.startsWith(config.key) ? base : `${config.key}_${SUFFIX[type] ?? "script"}`;
      scripts.push({ file, type, id: `customscript_${id}`, deploy: `customdeploy_${id}`, entries, params: [...params].sort(), attached: false });
    } else if (type) add(1, "warning", `Loại script “${type}” chưa được công cụ hỗ trợ kiểm tra`, `Kiểm tra lại chính tả. Các loại thường dùng: ${TYPE_NAMES.join(", ")}.`);
    info.set(file, { attach, tasks, buttons, returned });

    // Gọi tốn governance trong vòng lặp, và lỗi hay gặp theo ngữ cảnh
    const LOOPS = ["ForStatement", "ForOfStatement", "ForInStatement", "WhileStatement", "DoWhileStatement"];
    const isLoop = (n: any) => LOOPS.includes(n.type) || (n.type === "CallExpression" && ["forEach", "each"].includes(method(n)));
    ancestor(ast, {
      CallExpression(n: any, _: unknown, up: any[]) {
        const m = method(n), obj = n.callee.object?.name;
        const looped = up.slice(0, -1).some(isLoop);
        const costly = (obj === "record" && ["load", "submitFields", "delete", "create"].includes(m)) || (obj === "search" && ["lookupFields", "load"].includes(m)) || (["http", "https"].includes(obj) && ["get", "post", "request"].includes(m));
        if (looped && costly && type !== "MapReduceScript") add(line(n), "warning", `${obj}.${m} nằm trong vòng lặp`, "Mỗi lần gọi đều tốn governance và chậm; nhiều dòng sẽ lỗi SSS_USAGE_LIMIT_EXCEEDED. Nhiều bản ghi thì chuyển sang Map/Reduce, hoặc search một lần trước vòng lặp.");
        if (!isClient && type && ["alert", "confirm"].includes(n.callee.name)) add(line(n), "error", `${n.callee.name}() không có trên server`, "Dùng log.debug để xem giá trị, hoặc hiện thông báo bằng Client Script.");
        if (m === "each" && n.callee.object?.type === "CallExpression" && ["run", "iterator"].includes(method(n.callee.object))) {
          const cb = n.arguments[0];
          if (/Function/.test(cb?.type) && cb.body.type === "BlockStatement") {
            let ok = false;
            simple(cb.body, { ReturnStatement(r: any) { ok ||= !!r.argument; } });
            if (!ok) add(line(n), "warning", "each() không return true", "Không return true thì chỉ chạy dòng đầu tiên rồi dừng.");
          }
        }
      },
      MemberExpression(n: any) {
        if (type && !isClient && n.object.type === "Identifier" && ["window", "document"].includes(n.object.name)) add(line(n), "error", `${n.object.name} không có trên server`, "Phần thao tác với trang phải nằm trong Client Script.");
      },
    });
    if (type === "Suitelet" && !/\.method\b|\bmethod\b/.test(src)) add(line(define), "warning", "Suitelet chưa tách GET và POST", "Kiểm tra context.request.method: GET để hiện màn hình, POST để xử lý.");
  }

  crossCheck(files, scripts, info, problems);
  problems.sort((a, b) => (a.level === b.level ? a.file.localeCompare(b.file) || a.line - b.line : a.level === "error" ? -1 : 1));
  return { scripts, problems, steps: guide(files, scripts, config) };
}

const resolve = (from: string, rel: string) => {
  const parts = from.split("/").slice(0, -1);
  for (const p of rel.split("/")) if (p === "..") parts.pop(); else if (p !== ".") parts.push(p);
  const f = parts.join("/");
  return f.endsWith(".js") ? f : f + ".js";
};

/** Lỗi khó thấy nhất: mỗi file đều đúng nhưng tên không khớp nhau */
function crossCheck(files: Files, scripts: Script[], info: Map<string, any>, problems: Problem[]) {
  for (const [file, i] of info) {
    const add = (line: number, level: Problem["level"], text: string, help: string) => problems.push({ file, line, level, text, help });
    const clients: string[] = [];
    for (const a of i.attach) {
      const target = a.path.startsWith(".") ? resolve(file, a.path) : null;
      if (!target) continue;
      const client = scripts.find((s) => s.file === target);
      if (!(target in files)) add(a.line, "error", `clientScriptModulePath trỏ tới file không có: ${target}`, "Sửa lại đường dẫn, hoặc tạo file Client Script đó.");
      else if (client && client.type !== "ClientScript") add(a.line, "error", `${target} không phải Client Script`, "clientScriptModulePath chỉ nhận file có @NScriptType ClientScript.");
      else if (client) { client.attached = true; clients.push(target); }
    }
    for (const b of i.buttons)
      if (clients.length && !clients.some((c) => info.get(c)?.returned.includes(b.name))) add(b.line, "error", `Nút gọi hàm “${b.name}” nhưng Client Script không trả về hàm này`, `Thêm ${b.name} vào return { … } cuối file ${clients[0]}.`);
      else if (!clients.length) add(b.line, "warning", `Nút gọi hàm “${b.name}” nhưng form chưa gắn Client Script`, "Gán form.clientScriptModulePath = './ten-file.js'.");
    for (const t of i.tasks) {
      const src = files[file];
      // Giá trị có thể là hằng khai báo ở trên: const MR_SCRIPT = '…'
      const value = (n: any) => str(n) ?? (n?.type === "Identifier" ? new RegExp(`\\b${n.name}\\s*=\\s*['"\`]([^'"\`]+)`).exec(src)?.[1] ?? null : null);
      const id = value(prop(t.node, "scriptId")), deploy = value(prop(t.node, "deploymentId"));
      if (!id) continue;
      const target = scripts.find((s) => s.id === id);
      if (!target) { add(t.line, "warning", `Không có script nào trong dự án mang ID ${id}`, "Nếu script đó có sẵn trên NetSuite thì bỏ qua. Nếu là script của dự án này thì tên đang lệch nhau, job sẽ không chạy."); continue; }
      if (deploy && deploy !== target.deploy) add(t.line, "warning", `Deployment ${deploy} khác với hướng dẫn (${target.deploy})`, "ID trong code phải giống hệt ID của Deployment trên NetSuite.");
      const sent = (prop(t.node, "params")?.properties ?? []).map((p: any) => p.key?.name ?? p.key?.value).filter(Boolean) as string[];
      for (const p of sent) if (!target.params.includes(p)) add(t.line, "error", `Gửi tham số ${p} nhưng ${target.file} không đọc`, "Tên tham số hai bên phải giống hệt nhau.");
      for (const p of target.params) if (!sent.includes(p)) add(t.line, "warning", `${target.file} cần tham số ${p} nhưng ở đây không gửi`, "Script nhận sẽ lấy giá trị mặc định của Deployment, thường là trống.");
    }
  }
}
