import { bearer, built, json, rpc } from "@/lib/ns/server";

/** Tải file cài: cần phiên đăng nhập LeoEdu của người đã được duyệt */
export async function POST(req: Request) {
  const jwt = bearer(req);
  if (!jwt) return json({ error: "Cần đăng nhập." }, 401);
  try {
    const access = (await rpc("ns_my_access", {}, jwt)) as { status: string };
    if (access.status !== "approved") return json({ error: "Tài khoản chưa được duyệt." }, 403);
  } catch {
    return json({ error: "Không kiểm tra được quyền." }, 403);
  }
  return new Response(new Uint8Array(await built("extension.zip")), {
    headers: { "Content-Type": "application/zip", "Content-Disposition": 'attachment; filename="netsuite-supporter.zip"', "Cache-Control": "no-store" },
  });
}
