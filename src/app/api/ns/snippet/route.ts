import { authorize, json, rpc } from "@/lib/ns/server";

const MAX_CODE = 100_000;

/** Lưu đoạn code người dùng chọn vào tài khoản của họ */
export async function POST(req: Request) {
  const user = await authorize(req);
  if (user instanceof Response) return user;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  if (typeof b.code !== "string" || !b.code || b.code.length > MAX_CODE) return json({ error: "Đoạn code trống hoặc dài quá 100.000 ký tự." }, 400);
  try {
    const id = await rpc("ns_save_snippet", { p_token: user.token, p_title: text(b.title, 120), p_type: text(b.type, 60), p_entry: text(b.entry, 60), p_code: b.code });
    return json({ id });
  } catch (e) {
    console.error("ns_save_snippet", e);
    return json({ error: "Không lưu được. Có thể đã đủ 500 đoạn code, hãy xóa bớt trên LeoEdu." }, 400);
  }
}
