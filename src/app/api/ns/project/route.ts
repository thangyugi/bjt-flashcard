import { checkConfig } from "@/lib/ns/dev/blueprints";
import { scan } from "@/lib/ns/dev/scan";
import type { Files } from "@/lib/ns/dev/types";
import { authorize, json, rpc } from "@/lib/ns/server";

interface Project {
  title: string;
  config: unknown;
  files: Files;
  done: Record<string, boolean>;
}

/** Khung công cụ trên NetSuite: danh sách dự án, các bước của một dự án, đánh dấu bước đã xong */
export async function POST(req: Request) {
  const user = await authorize(req);
  if (user instanceof Response) return user;
  const b = (await req.json().catch(() => ({}))) as { id?: unknown; step?: unknown; on?: unknown };
  try {
    if (typeof b.id !== "string") return json({ projects: await rpc("ns_token_projects", { p_token: user.token }) });
    if (typeof b.step === "string") {
      await rpc("ns_token_mark_step", { p_token: user.token, p_id: b.id, p_step: b.step, p_on: b.on === true });
      return json({ ok: true });
    }
    const p = (await rpc("ns_token_project", { p_token: user.token, p_id: b.id })) as Project | null;
    if (!p) return json({ error: "Không tìm thấy dự án." }, 404);
    const { steps, problems } = scan(p.files, checkConfig(p.config));
    return json({ title: p.title, steps, done: p.done, errors: problems.filter((x) => x.level === "error").length, files: p.files });
  } catch (e) {
    console.error("ns/project", e);
    return json({ error: "Không đọc được dự án." }, 400);
  }
}
