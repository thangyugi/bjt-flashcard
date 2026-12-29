import { BadRequest, runOp } from "@/lib/ns/ops";
import { denied, json } from "@/lib/ns/server";

const MAX_BYTES = 3_500_000;

export async function POST(req: Request) {
  const no = await denied(req);
  if (no) return no;
  const text = await req.text();
  if (text.length > MAX_BYTES) return json({ error: "Dữ liệu quá lớn." }, 413);
  try {
    const { op, args } = JSON.parse(text) as { op?: unknown; args?: unknown };
    return json({ result: await runOp(op, args) });
  } catch (e) {
    // Không ghi nội dung người dùng gửi vào log
    return json({ error: e instanceof BadRequest ? e.message : "Không xử lý được dữ liệu này." }, 400);
  }
}
