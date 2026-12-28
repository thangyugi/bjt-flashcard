import { CODE_THEMES } from "@/lib/ns/code-theme";
import { authorize, json, rpc } from "@/lib/ns/server";

/** Khung công cụ lưu cài đặt vào tài khoản. Màu code và địa chỉ trang hỗ trợ. */
export async function POST(req: Request) {
  const user = await authorize(req);
  if (user instanceof Response) return user;
  const { theme, help } = (await req.json().catch(() => ({}))) as { theme?: unknown; help?: unknown };
  if (typeof help === "string") {
    if (help && (help.length > 300 || !URL.canParse(help) || new URL(help).protocol !== "https:")) return json({ error: "Địa chỉ phải bắt đầu bằng https://" }, 400);
    await rpc("ns_token_set_prefs", { p_token: user.token, p: { help } });
    return json({ ok: true });
  }
  if (typeof theme !== "string" || !Object.hasOwn(CODE_THEMES, theme)) return json({ error: "Không có màu này." }, 400);
  await rpc("ns_token_set_prefs", { p_token: user.token, p: { theme } });
  return json({ ok: true });
}
