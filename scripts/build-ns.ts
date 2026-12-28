/**
 * Đóng gói NetSuite Supporter → netsuite-supporter/dist/ (không commit, không nằm trong public/):
 *   panel.json     giao diện (html, css, js đã nén, đổi tên biến)     → /api/ns/app
 *   worker.js      phần đọc trang NetSuite, chạy nền                  → /api/ns/app
 *   extension.zip  file cài, chỉ có cái vỏ                            → /api/ns/extension
 * Chạy tự động trước `next dev` / `next build`. Địa chỉ app ghi vào extension: NS_APP_ORIGIN, mặc định bên dưới.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { crc32 } from "node:zlib";
import { transformSync } from "esbuild";

const ROOT = path.join(__dirname, "..", "netsuite-supporter");
const DIST = path.join(ROOT, "dist");
const dev = process.argv.includes("--dev");
const ORIGIN = new URL(process.env.NS_APP_ORIGIN || (dev ? "http://localhost:3000" : "https://bjt-flashcard.vercel.app"));

const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");
const min = (code: string, loader: "js" | "css" = "js") => transformSync(code, { loader, minify: true, charset: "utf8", target: "chrome135" }).code.trim();
/** Bọc nhiều file dùng chung biến thành một biểu thức hàm */
const fn = (args: string, body: string) => min(`export default function(${args}){${body}\n}`).replace(/^export default\s*/, "").replace(/;$/, "");

/** Zip không nén (đủ cho vài file nhỏ, khỏi thêm thư viện) */
function zip(files: [string, Buffer][]): Buffer {
  const out: Buffer[] = [], dir: Buffer[] = [];
  let at = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name), crc = crc32(data);
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0);
    common.writeUInt16LE(0x0800, 2); // tên file UTF-8
    common.writeUInt16LE(0x21, 8); // 1980-01-01: cùng nguồn thì cùng file zip
    common.writeUInt32LE(crc, 10);
    common.writeUInt32LE(data.length, 14);
    common.writeUInt32LE(data.length, 18);
    common.writeUInt16LE(n.length, 22);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(at, 10);
    out.push(Buffer.from("PK\x03\x04"), common, n, data);
    dir.push(Buffer.from("PK\x01\x02\x14\x00"), common, tail, n);
    at += 30 + n.length + data.length;
  }
  const d = Buffer.concat(dir), end = Buffer.alloc(18);
  end.writeUInt16LE(files.length, 4);
  end.writeUInt16LE(files.length, 6);
  end.writeUInt32LE(d.length, 8);
  end.writeUInt32LE(at, 12);
  return Buffer.concat([...out, d, Buffer.from("PK\x05\x06"), end]);
}

rmSync(DIST, { recursive: true, force: true });
mkdirSync(path.join(DIST, "extension"), { recursive: true });

// Dùng chung với trang Lịch sử nên là module; ở đây gộp thẳng vào hàm của khung công cụ
const codeTheme = readFileSync("src/lib/ns/code-theme.js", "utf8").replace(/^export /gm, "");
writeFileSync(
  path.join(DIST, "panel.json"),
  JSON.stringify({ html: read("client/panel.html"), css: min(read("client/panel.css"), "css"), js: fn("BRIDGE,BOOT", `${codeTheme}\n${read("client/panel.js")}\n${read("client/features.js")}`) })
);
writeFileSync(path.join(DIST, "worker.js"), fn("BRIDGE", `const PAGE=${JSON.stringify(min(read("client/page.js")))};\n${read("client/worker.js")}`));

const files = readdirSync(path.join(ROOT, "extension")).sort().map((name): [string, Buffer] => {
  if (name.endsWith(".png")) return [name, readFileSync(path.join(ROOT, "extension", name))];
  // Mẫu địa chỉ của Chrome không có cổng: http://localhost/* khớp mọi cổng
  const text = read(`extension/${name}`).replaceAll("__APP__", ORIGIN.origin).replaceAll("__APP_MATCH__", `${ORIGIN.protocol}//${ORIGIN.hostname}/*`);
  return [name, Buffer.from(name.endsWith(".js") ? min(text) : text)];
});
for (const [name, data] of files) writeFileSync(path.join(DIST, "extension", name), data);
writeFileSync(path.join(DIST, "extension.zip"), zip(files.map(([n, d]) => [`netsuite-supporter/${n}`, d])));
console.log(`NetSuite Supporter: đã đóng gói cho ${ORIGIN.origin}`);
