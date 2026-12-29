import { boot } from "@/lib/ns/ops";
import { authorize, built, json } from "@/lib/ns/server";

/** Giao diện hoặc phần xử lý trang NetSuite: chỉ gửi xuống cho thiết bị đang được phép dùng */
export async function POST(req: Request) {
  const user = await authorize(req);
  if (user instanceof Response) return user;
  const { part } = (await req.json().catch(() => ({}))) as { part?: string };
  if (part === "worker") return json({ js: await built("worker.js").then(String) });
  return json({ ...JSON.parse(String(await built("panel.json"))), boot: { ...boot(), log: user.log, prefs: user.prefs } });
}
