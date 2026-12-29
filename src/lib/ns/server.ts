import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const NO_STORE = { "Cache-Control": "no-store" };
export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: NO_STORE });

export const bearer = (req: Request) => /^Bearer (\S{20,4096})$/.exec(req.headers.get("authorization") ?? "")?.[1] ?? null;

/** Gọi hàm public.* của Supabase; `jwt` là phiên của người dùng (bỏ trống: quyền khách) */
export async function rpc(fn: string, args: object, jwt?: string): Promise<unknown> {
  if (!URL_ || !KEY) throw new Error("Chưa cấu hình Supabase");
  const res = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: KEY, Authorization: `Bearer ${jwt ?? KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${fn}: ${res.status}`);
  return res.status === 204 ? null : res.json();
}

/**
 * Cổng của mọi API NetSuite Supporter: kiểm tra mã thiết bị trong database ở MỖI lần gọi, nên thu hồi có hiệu lực ngay.
 * Trả null khi được phép, ngược lại trả câu trả lời lỗi. Không hỏi được database thì từ chối (503), không cho qua.
 */
export async function denied(req: Request): Promise<Response | null> {
  const r = await authorize(req);
  return r instanceof Response ? r : null;
}

/** Như denied(), nhưng khi được phép thì trả mã thiết bị và lựa chọn lưu lịch sử của người dùng */
export async function authorize(req: Request): Promise<Response | { token: string; log: { on: boolean; docs: boolean }; prefs: Record<string, unknown> }> {
  const token = bearer(req);
  if (!token) return json({ error: "expired" }, 401);
  try {
    const r = (await rpc("ns_check_token", { p_token: token })) as { ok: boolean; reason?: string; log_on?: boolean; log_docs?: boolean; prefs?: Record<string, unknown> };
    return r.ok ? { token, log: { on: !!r.log_on, docs: !!r.log_docs }, prefs: r.prefs ?? {} } : json({ error: r.reason ?? "expired" }, 401);
  } catch (e) {
    console.error("ns_check_token", e);
    return json({ error: "unavailable" }, 503);
  }
}

/** Cổng cho trang LeoEdu: phiên đăng nhập của tài khoản đã được duyệt. Trả null khi được phép. */
export async function deniedUser(req: Request): Promise<Response | null> {
  const jwt = bearer(req);
  if (!jwt) return json({ error: "Cần đăng nhập." }, 401);
  try {
    const access = (await rpc("ns_my_access", {}, jwt)) as { status: string };
    return access.status === "approved" ? null : json({ error: "Tài khoản chưa được duyệt." }, 403);
  } catch {
    return json({ error: "Không kiểm tra được quyền." }, 403);
  }
}

/** File do scripts/build-ns.ts tạo lúc build (không nằm trong public/) */
export const built = (name: "panel.json" | "worker.js" | "sim.js" | "extension.zip") =>
  readFile(path.join(process.cwd(), "netsuite-supporter", "dist", name));
