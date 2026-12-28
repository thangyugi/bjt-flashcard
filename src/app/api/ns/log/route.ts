import { authorize, json, rpc } from "@/lib/ns/server";

/** Ghi lịch sử thao tác. Database lọc lại từng khóa (tools.clean_detail) và tôn trọng lựa chọn tắt của người dùng. */
export async function POST(req: Request) {
  const user = await authorize(req);
  if (user instanceof Response) return user;
  const text = await req.text();
  if (text.length > 600_000) return json({ error: "Dữ liệu quá lớn." }, 413);
  try {
    if (user.log.on) await rpc("ns_log", { p_token: user.token, p_events: (JSON.parse(text) as { events: unknown }).events });
    return json({ log: user.log });
  } catch (e) {
    console.error("ns_log", e);
    return json({ error: "Không ghi được lịch sử." }, 400);
  }
}
