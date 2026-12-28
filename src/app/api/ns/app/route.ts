import { boot } from "@/lib/ns/ops";
import { built, denied, json } from "@/lib/ns/server";

/** Giao diện hoặc phần xử lý trang NetSuite: chỉ gửi xuống cho thiết bị đang được phép dùng */
export async function POST(req: Request) {
  const no = await denied(req);
  if (no) return no;
  const { part } = (await req.json().catch(() => ({}))) as { part?: string };
  if (part === "worker") return json({ js: await built("worker.js").then(String) });
  return json({ ...JSON.parse(String(await built("panel.json"))), boot: boot() });
}
