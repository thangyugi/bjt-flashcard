import { built, deniedUser } from "@/lib/ns/server";

/** Tải file cài: cần phiên đăng nhập LeoEdu của người đã được duyệt */
export async function POST(req: Request) {
  const no = await deniedUser(req);
  if (no) return no;
  return new Response(new Uint8Array(await built("extension.zip")), {
    headers: { "Content-Type": "application/zip", "Content-Disposition": 'attachment; filename="netsuite-supporter.zip"', "Cache-Control": "no-store" },
  });
}
