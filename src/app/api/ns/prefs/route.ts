import { CODE_THEMES } from "@/lib/ns/code-theme";
import { authorize, json, rpc } from "@/lib/ns/server";

/** Khung công cụ lưu cài đặt vào tài khoản. Hiện chỉ có màu code. */
export async function POST(req: Request) {
  const user = await authorize(req);
  if (user instanceof Response) return user;
  const { theme } = (await req.json().catch(() => ({}))) as { theme?: unknown };
  if (typeof theme !== "string" || !Object.hasOwn(CODE_THEMES, theme)) return json({ error: "Không có màu này." }, 400);
  await rpc("ns_token_set_prefs", { p_token: user.token, p: { theme } });
  return json({ ok: true });
}
