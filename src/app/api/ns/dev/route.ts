import { BLUEPRINTS, checkConfig, createFiles, DEFAULTS, suggest } from "@/lib/ns/dev/blueprints";
import { buildPrompt } from "@/lib/ns/dev/prompt";
import { DEFINE_DTS, scaffold } from "@/lib/ns/dev/scaffold";
import { scan } from "@/lib/ns/dev/scan";
import type { Files } from "@/lib/ns/dev/types";
import { BadRequest } from "@/lib/ns/ops";
import { built, deniedUser, json } from "@/lib/ns/server";
import { zip } from "@/lib/ns/zip";

const MAX = 2_500_000;
type Body = { op?: string; config?: unknown; title?: unknown; spec?: unknown; files?: unknown; prefs?: unknown };

const text = (v: unknown) => (typeof v === "string" ? v : "");
function filesOf(v: unknown): Files {
  if (!v || typeof v !== "object") throw new BadRequest("Thiếu file.");
  const out = Object.entries(v).filter((e): e is [string, string] => typeof e[1] === "string");
  if (out.length > 200) throw new BadRequest("Dự án có quá nhiều file.");
  if (out.some(([f]) => !/^(src|tests)\/[\w./-]+$/.test(f) || f.includes(".."))) throw new BadRequest("Tên file không hợp lệ.");
  return Object.fromEntries(out);
}

/** Khu Dự án trên trang LeoEdu: mẫu code, soát code, hướng dẫn, bộ mô phỏng. Không lưu lại đầu vào. */
export async function POST(req: Request) {
  const no = await deniedUser(req);
  if (no) return no;
  const raw = await req.text();
  if (raw.length > MAX) return json({ error: "Dự án quá lớn." }, 413);
  try {
    const b = JSON.parse(raw) as Body;
    switch (b.op) {
      case "meta":
        return json({ blueprints: BLUEPRINTS, defaults: DEFAULTS });
      case "suggest":
        return json(suggest(text(b.spec)));
      case "create": {
        const config = checkConfig(b.config);
        return json({ config, files: await createFiles(config, text(b.title)) });
      }
      case "scan":
        return json(scan(filesOf(b.files), checkConfig(b.config)));
      case "prompt":
        return json({ text: buildPrompt(text(b.title), text(b.spec), filesOf(b.files), checkConfig(b.config)) });
      case "tools":
        return json({ sim: String(await built("sim.js")), define: DEFINE_DTS });
      case "scaffold":
        return json({ files: scaffold(prefsOf(b.prefs)) });
      case "zip": {
        const { key } = checkConfig(b.config);
        const all = { ...scaffold(prefsOf(b.prefs)), ...filesOf(b.files) };
        const data = zip(Object.entries(all).map(([f, t]) => [`${key}/${f}`, Buffer.from(t)]));
        return new Response(new Uint8Array(data), { headers: { "Content-Type": "application/zip", "Cache-Control": "no-store" } });
      }
      default:
        return json({ error: "Không có mục này." }, 400);
    }
  } catch (e) {
    if (e instanceof BadRequest || e instanceof SyntaxError) return json({ error: e instanceof BadRequest ? e.message : "Dữ liệu không hợp lệ." }, 400);
    console.error("ns/dev", e);
    return json({ error: "Máy chủ gặp lỗi khi xử lý." }, 500);
  }
}

function prefsOf(v: unknown) {
  const p = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const num = (x: unknown, d: number, lo: number, hi: number) => (typeof x === "number" && x >= lo && x <= hi ? Math.round(x) : d);
  return { tab: num(p.tab, 2, 1, 8), single: p.single !== false, semi: p.semi !== false, width: num(p.width, 120, 60, 200) };
}
