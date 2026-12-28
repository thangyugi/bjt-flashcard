import { bearer, json, rpc } from "@/lib/ns/server";

/** Tắt công cụ trên một trình duyệt: hủy mã thiết bị */
export async function POST(req: Request) {
  const token = bearer(req);
  if (token) await rpc("ns_sign_out", { p_token: token }).catch((e) => console.error("ns_sign_out", e));
  return json({ ok: true });
}
