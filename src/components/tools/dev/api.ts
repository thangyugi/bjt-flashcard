import { supabase } from "@/lib/supabase/client";
import type { Config, Files, Report } from "@/lib/ns/dev/types";

export interface Blueprint {
  id: string;
  name: string;
  scripts: string[];
  text: string;
}
export interface Project {
  id: string;
  title: string;
  spec: string;
  config: Config;
  files: Files;
  done: Record<string, boolean>;
  rev: number;
}
export interface Suggestion {
  found: { script: string; why: string; word: string }[];
  blueprint: string;
  field?: string;
}

async function call(body: object): Promise<Response> {
  const session = (await supabase()?.auth.getSession())?.data.session;
  const res = await fetch("/api/ns/dev", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "Máy chủ báo lỗi.");
  return res;
}
const ask = <T,>(op: string, body: object = {}) => call({ op, ...body }).then((r) => r.json() as Promise<T>);

let tools: Promise<{ sim: string; define: string }> | null = null;
export const dev = {
  meta: () => ask<{ blueprints: Blueprint[]; defaults: Config }>("meta"),
  suggest: (spec: string) => ask<Suggestion>("suggest", { spec }),
  create: (title: string, config: Config) => ask<{ config: Config; files: Files }>("create", { title, config }),
  scan: (files: Files, config: Config) => ask<Report>("scan", { files, config }),
  prompt: (p: Project) => ask<{ text: string }>("prompt", { title: p.title, spec: p.spec, files: p.files, config: p.config }),
  scaffold: (prefs: object) => ask<{ files: Files }>("scaffold", { prefs }),
  zip: (files: Files, config: Config, prefs: object) => call({ op: "zip", files, config, prefs }).then((r) => r.blob()),
  tools: () =>
    (tools ??= ask<{ sim: string; define: string }>("tools").catch((e) => {
      tools = null;
      throw e;
    })),
};

/** Đọc các khối "=== FILE: … ===" trong câu trả lời đã dán */
export function parseFiles(text: string): Files {
  const out: Files = {};
  for (const m of text.replace(/\r\n/g, "\n").matchAll(/^=== FILE: ((?:src|tests)\/[\w./-]+) ===\n([\s\S]*?)\n=== END ===/gm)) {
    if (m[1].includes("..")) continue;
    out[m[1]] = m[2].replace(/^```\w*\n/, "").replace(/\n```\s*$/, "") + "\n";
  }
  return out;
}
