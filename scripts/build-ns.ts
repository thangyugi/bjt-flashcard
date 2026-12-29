/**
 * Đóng gói NetSuite Supporter → netsuite-supporter/dist/ (không commit, không nằm trong public/):
 *   panel.json     giao diện (html, css, js đã nén, đổi tên biến)     → /api/ns/app
 *   worker.js      phần đọc trang NetSuite, chạy nền                  → /api/ns/app
 *   sim.js         mô phỏng NetSuite cho khu Dự án                    → /api/ns/dev
 *   templates.json mẫu dự án                                          → /api/ns/dev
 *   extension.zip  file cài, chỉ có cái vỏ                            → /api/ns/extension
 * Chạy tự động trước `next dev` / `next build`. Địa chỉ app ghi vào extension: NS_APP_ORIGIN, mặc định bên dưới.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { transformSync } from "esbuild";
import { zip } from "../src/lib/ns/zip";

const ROOT = path.join(__dirname, "..", "netsuite-supporter");
const DIST = path.join(ROOT, "dist");
const dev = process.argv.includes("--dev");
const ORIGIN = new URL(process.env.NS_APP_ORIGIN || (dev ? "http://localhost:3000" : "https://bjt-flashcard.vercel.app"));

const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");
const min = (code: string, loader: "js" | "css" = "js") => transformSync(code, { loader, minify: true, charset: "utf8", target: "chrome135" }).code.trim();
/** Bọc nhiều file dùng chung biến thành một biểu thức hàm */
const fn = (args: string, body: string) => min(`export default function(${args}){${body}\n}`).replace(/^export default\s*/, "").replace(/;$/, "");

rmSync(DIST, { recursive: true, force: true });
mkdirSync(path.join(DIST, "extension"), { recursive: true });

// Dùng chung với trang Lịch sử nên là module; ở đây gộp thẳng vào hàm của khung công cụ
const codeTheme = readFileSync("src/lib/ns/code-theme.js", "utf8").replace(/^export /gm, "");
writeFileSync(
  path.join(DIST, "panel.json"),
  JSON.stringify({ html: read("client/panel.html"), css: min(read("client/panel.css"), "css"), js: fn("BRIDGE,BOOT", `${codeTheme}\n${read("client/panel.js")}\n${read("client/scripts.js")}\n${read("client/features.js")}`) })
);
writeFileSync(path.join(DIST, "worker.js"), fn("BRIDGE", `const PAGE=${JSON.stringify(min(read("client/page.js")))};\n${read("client/worker.js")}`));

writeFileSync(path.join(DIST, "sim.js"), min(`(()=>{${read("client/sim.js")}\n})()`));

// Mẫu dự án: giữ nguyên chú thích vì người học đọc code này
const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const TPL = path.join(ROOT, "templates");
const templates: Record<string, Record<string, string>> = {};
for (const f of walk(TPL)) {
  const [id, ...rest] = path.relative(TPL, f).split(path.sep);
  (templates[id] ??= {})[rest.join("/")] = readFileSync(f, "utf8");
}
writeFileSync(path.join(DIST, "templates.json"), JSON.stringify(templates));

// Kiểu SuiteScript (thư viện mở, MIT) để editor gợi ý: file tĩnh, không phải code của công cụ
const TYPES = "node_modules/@hitc/netsuite-types";
mkdirSync("public/ns", { recursive: true });
writeFileSync("public/ns/types.json", JSON.stringify(Object.fromEntries(walk(`${TYPES}/N`).filter((f) => f.endsWith(".d.ts")).map((f) => [path.relative(TYPES, f).split(path.sep).join("/"), readFileSync(f, "utf8")]))));

const files = readdirSync(path.join(ROOT, "extension")).sort().map((name): [string, Buffer] => {
  if (name.endsWith(".png")) return [name, readFileSync(path.join(ROOT, "extension", name))];
  // Mẫu địa chỉ của Chrome không có cổng: http://localhost/* khớp mọi cổng
  const text = read(`extension/${name}`).replaceAll("__APP__", ORIGIN.origin).replaceAll("__APP_MATCH__", `${ORIGIN.protocol}//${ORIGIN.hostname}/*`);
  return [name, Buffer.from(name.endsWith(".js") ? min(text) : text)];
});
for (const [name, data] of files) writeFileSync(path.join(DIST, "extension", name), data);
writeFileSync(path.join(DIST, "extension.zip"), zip(files.map(([n, d]) => [`netsuite-supporter/${n}`, d])));
console.log(`NetSuite Supporter: đã đóng gói cho ${ORIGIN.origin}`);
