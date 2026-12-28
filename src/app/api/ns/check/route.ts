import { denied, json } from "@/lib/ns/server";

export async function POST(req: Request) {
  return (await denied(req)) ?? json({ ok: true });
}
