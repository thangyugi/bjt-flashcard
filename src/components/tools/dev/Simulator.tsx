"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { btn } from "@/components/ui/page";
import { cn } from "@/lib/utils";
import type { Config, Files, Script } from "@/lib/ns/dev/types";
import { nsBtn } from "../shared";
import { selectClass } from "../HistoryList";
import { dev } from "./api";
import { instrument } from "./instrument";

interface Log {
  level: string;
  title: string;
  details: string;
  script: string;
  file?: string;
  line?: number;
}
interface Job {
  taskId: string;
  file: string;
  status: string;
  stage: string | null;
  ok: number;
  failed: number;
}
export interface TestResult {
  name: string;
  ok: boolean;
  error: string;
  file?: string;
  line?: number;
  logs: Log[];
}
type FromFrame =
  | { type: "ready" }
  | { type: "idle"; records: Record<string, unknown[]> }
  | ({ type: "log" } & Log)
  | { type: "jobs"; jobs: Job[] }
  | { type: "tests"; running: boolean; count: number; results: TestResult[] };

const CSS = `*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;padding:14px;font:13px/1.55 system-ui,"Hiragino Sans","Yu Gothic UI",Meiryo,sans-serif;color:#1c1917;background:#fff}
h1{font-size:19px;margin:0 0 10px}h2{font-size:14px;margin:18px 0 6px}fieldset{border:1px solid #e8e2da;margin:12px 0;padding:8px 12px 12px}legend{font-weight:700;padding:0 5px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px 16px}.fld{display:flex;flex-direction:column;gap:3px;font-size:12px;color:#57524d}
input:not([type=checkbox]),select,textarea{font:inherit;font-size:13px;color:#1c1917;min-height:30px;border:1px solid #d6cec4;border-radius:6px;padding:4px 8px;background:#fff;width:100%}input[type=checkbox]{width:16px;height:16px;accent-color:#36677d}
input[readonly],textarea[readonly]{background:#f3efea}button{font:inherit;font-weight:600;min-height:30px;padding:3px 14px;border:1px solid #d6cec4;border-radius:7px;background:#fff;cursor:pointer}button.primary{background:#36677d;border-color:#36677d;color:#fff}button:disabled{opacity:.5}
.btns{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.tbl{overflow:auto}table{border-collapse:collapse;width:100%}th,td{border:1px solid #d6cec4;padding:5px 8px;text-align:left;white-space:nowrap}th{background:#f3efea;font-size:12px}
.msg{border:1px solid #a9c3ce;background:#e7eff2;padding:8px 11px;margin:8px 0;overflow-wrap:anywhere}.msg.error{border-color:#e3a5ab;background:#fbedee}.msg.warning{border-color:#ecd6ab;background:#fdf4e3}.msg.confirmation{border-color:#a8d0bc;background:#eaf4ef}
.muted{color:#736b64}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.6 ui-monospace,Menlo,Consolas,monospace}.dlg{position:fixed;inset:0;display:grid;place-items:center;background:#1c191766;z-index:9}.dlgbox{width:min(380px,90%);background:#fff;border:1px solid #d6cec4;border-radius:10px;padding:16px}.dlgbox .btns{justify-content:flex-end;margin-bottom:0}`;

const LEVEL: Record<string, string> = { ERROR: "text-brand", WARN: "text-[#8a5600]", FLAG: "text-[#2a5265]", AUDIT: "text-ok" };
const TYPE_LABEL: Record<string, string> = { Suitelet: "Mở màn hình", MapReduceScript: "Chạy Map/Reduce", ScheduledScript: "Chạy Scheduled", Restlet: "Gọi RESTlet" };

interface Props {
  files: Files;
  scripts: Script[];
  config: Config;
  flags: Record<string, number[]>;
  onOpen: (file: string, line: number) => void;
  onTests: (r: { ok: number; total: number }) => void;
}

/** Chạy thử script với dữ liệu mẫu. Code của người dùng chạy trong iframe sandbox: không cùng nguồn, không có mạng. */
export function Simulator({ files, scripts, config, flags, onOpen, onTests }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef<((v: void) => void) | null>(null);
  const [doc, setDoc] = useState("");
  const [error, setError] = useState("");
  const [logs, setLogs] = useState<Log[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [tests, setTests] = useState<{ running: boolean; count: number; results: TestResult[] } | null>(null);
  const [records, setRecords] = useState<Record<string, unknown[]>>({});
  const [view, setView] = useState<"tests" | "log" | "data">("tests");
  const [pause, setPause] = useState(true);
  const [busy, setBusy] = useState(false);
  const [params, setParams] = useState<Record<string, string>>({});

  const targets = useMemo(() => {
    const list = scripts.filter((s) => TYPE_LABEL[s.type]).map((s) => ({ id: s.file, label: `${TYPE_LABEL[s.type]} · ${s.file.replace("src/", "")}`, script: s as Script | null }));
    if (scripts.some((s) => s.type === "UserEventScript" || (s.type === "ClientScript" && !s.attached)))
      list.push({ id: "new", label: `Form tạo mới · ${config.record}`, script: null }, { id: "edit", label: `Form sửa bản ghi đầu tiên · ${config.record}`, script: null });
    // Màn hình là thứ người dùng thấy đầu tiên
    return list.sort((a, b) => Number(b.script?.type === "Suitelet") - Number(a.script?.type === "Suitelet"));
  }, [scripts, config.record]);
  const [picked, setPicked] = useState("");
  const target = targets.find((t) => t.id === picked) ?? targets[0];

  const latest = useRef(onTests);
  useEffect(() => {
    latest.current = onTests;
  });
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      const m = e.data as FromFrame;
      if (m.type === "ready") ready.current?.();
      else if (m.type === "log") setLogs((l) => [...l.slice(-499), m]);
      else if (m.type === "jobs") setJobs(m.jobs);
      else if (m.type === "idle") {
        setRecords(m.records);
        setBusy(false);
      } else if (m.type === "tests") {
        setTests(m);
        if (!m.running) {
          setBusy(false);
          latest.current({ ok: m.results.filter((r) => r.ok).length, total: m.results.length });
        }
      }
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);

  const send = (m: object) => frame.current?.contentWindow?.postMessage(m, "*"); // iframe sandbox không có nguồn cố định

  /** Mỗi lần chạy dùng một trang mới tinh, nên script treo hay biến còn sót không ảnh hưởng lần sau */
  const run = useCallback(
    async (act: object, keep = false) => {
      setError("");
      setBusy(true);
      try {
        if (!keep || !frame.current?.contentWindow) {
          const { sim } = await dev.tools();
          const wait = new Promise<void>((ok, no) => {
            ready.current = ok;
            setTimeout(() => no(new Error("Khung chạy thử không trả lời. Có thể trình duyệt đang chặn.")), 10000);
          });
          const csp = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data:";
          setDoc(`<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>${Date.now()}</title><style>${CSS}</style><div id="screen"></div><script>${sim.replaceAll("</script", "<\\/script")}</script>`);
          setLogs([]);
          setJobs([]);
          await wait;
        }
        const code = Object.fromEntries(Object.entries(files).map(([f, t]) => [f, f.endsWith(".js") ? instrument(f, t, flags[f] ?? [], pause).code : t]));
        send({ type: "files", files: code, scripts, fresh: !keep });
        send({ type: "act", ...act });
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setBusy(false);
      }
    },
    [files, scripts, flags, pause]
  );

  const start = () => {
    if (!target) return;
    setView("log");
    const s = target.script;
    if (!s) return void run({ name: "record", record: config.record, id: target.id === "edit" ? firstId(files, config.record) : undefined });
    if (s.type === "Suitelet") return void run({ name: "open", file: s.file });
    if (s.type === "Restlet") {
      try {
        return void run({ name: "rest", file: s.file, method: params.method || s.entries[0], body: JSON.parse(params.body || "{}") });
      } catch {
        return setError("Dữ liệu gửi đi phải là JSON, ví dụ {\"id\": 101}.");
      }
    }
    run({ name: "job", file: s.file, params: Object.fromEntries(s.params.map((p) => [p, params[p] ?? ""])) });
  };
  const testFile = "tests/kiem-thu.js";
  const runTests = () => {
    setView("tests");
    setTests(null);
    void run({ name: "tests", file: testFile });
  };
  const flagCount = Object.values(flags).flat().length;
  const passed = tests?.results.filter((r) => r.ok).length ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <button type="button" className={cn(nsBtn, btn.sm)} disabled={busy || !files[testFile]} onClick={runTests}>
          Chạy tất cả kiểm thử
        </button>
        <span className="text-ink-3">hoặc</span>
        <select aria-label="Chạy phần nào" className={selectClass} value={target?.id ?? ""} onChange={(e) => setPicked(e.target.value)}>
          {targets.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
        <button type="button" className={cn(btn.ghost, btn.sm)} disabled={busy || !target} onClick={start}>
          Chạy
        </button>
        <label className="flex items-center gap-2 text-[14px] text-ink-2">
          <input type="checkbox" className="h-4 w-4 accent-[#36677d]" checked={pause} onChange={(e) => setPause(e.target.checked)} />
          Dừng tại cờ khi F12 đang mở{flagCount > 0 && ` (${flagCount} cờ)`}
        </label>
      </div>
      {target?.script && ["MapReduceScript", "ScheduledScript"].includes(target.script.type) && target.script.params.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {target.script.params.map((p) => (
            <label key={p} className="flex flex-col gap-1 text-[13.5px] text-ink-2">
              {p}
              <input className={cn(selectClass, "w-full")} placeholder={/ids/.test(p) ? '["101","102"]' : ""} value={params[p] ?? ""} onChange={(e) => setParams({ ...params, [p]: e.target.value })} />
            </label>
          ))}
        </div>
      )}
      {target?.script?.type === "Restlet" && (
        <div className="flex flex-wrap gap-3">
          <select aria-label="Phương thức" className={selectClass} value={params.method ?? ""} onChange={(e) => setParams({ ...params, method: e.target.value })}>
            {target.script.entries.map((x) => (
              <option key={x} value={x}>
                {x.toUpperCase()}
              </option>
            ))}
          </select>
          <input aria-label="Dữ liệu gửi đi (JSON)" className={cn(selectClass, "min-w-[260px] flex-1")} placeholder='{"id": 101, "value": "ABC"}' value={params.body ?? ""} onChange={(e) => setParams({ ...params, body: e.target.value })} />
        </div>
      )}
      {error && (
        <p role="alert" className="text-brand">
          {error}
        </p>
      )}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="eyebrow-label">Màn hình NetSuite mô phỏng</h3>
          {doc ? (
            <iframe ref={frame} title="Màn hình NetSuite mô phỏng" sandbox="allow-scripts allow-modals" srcDoc={doc} className="h-[560px] w-full border border-line-strong bg-white" />
          ) : (
            <div className="grid h-[240px] place-items-center border border-dashed border-line-strong px-6 text-center text-ink-3">Bấm “Chạy tất cả kiểm thử”, hoặc chọn một phần rồi bấm “Chạy”.</div>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Kết quả">
            {(
              [
                ["tests", tests ? `Kiểm thử ${passed}/${tests.count}` : "Kiểm thử"],
                ["log", `Log (${logs.length})`],
                ["data", "Dữ liệu"],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={view === id} className={cn(view === id ? nsBtn : btn.ghost, btn.sm)} onClick={() => setView(id)}>
                {label}
              </button>
            ))}
          </div>
          {jobs.length > 0 && view !== "tests" && (
            <ul className="flex flex-col gap-1 border border-line-strong px-3 py-2 text-[13.5px]" aria-live="polite">
              {jobs.map((j) => (
                <li key={j.taskId}>
                  <b>{j.file.replace("src/", "")}</b> · {j.status}
                  {j.stage && ` · ${j.stage}`}
                  {j.status === "COMPLETE" && ` · thành công ${j.ok}, lỗi ${j.failed}`}
                </li>
              ))}
            </ul>
          )}
          <div className="max-h-[520px] min-h-[120px] overflow-auto">
            {view === "tests" &&
              (!tests ? (
                <p className="text-[14.5px] text-ink-2">{busy ? "Đang chạy…" : "Mỗi ý trong yêu cầu nên có một ca kiểm thử trong tests/kiem-thu.js."}</p>
              ) : (
                <ul className="flex flex-col">
                  {tests.results.map((r) => (
                    <li key={r.name} className="border-b border-line py-2.5 text-[14.5px]">
                      <p className="flex gap-2.5">
                        <b className={r.ok ? "text-ok" : "text-brand"}>{r.ok ? "Đạt" : "Lỗi"}</b>
                        <span>{r.name}</span>
                      </p>
                      {!r.ok && (
                        <div className="mt-1.5 flex flex-col gap-1.5 text-[13.5px] text-ink-2">
                          <p className="break-words">{r.error}</p>
                          {r.logs.map((l, i) => (
                            <LogLine key={i} log={l} onOpen={onOpen} />
                          ))}
                          {r.file && r.line && (
                            <button type="button" className={cn(btn.ghost, btn.sm, "self-start")} onClick={() => onOpen(r.file!, r.line!)}>
                              Mở {r.file} dòng {r.line}
                            </button>
                          )}
                        </div>
                      )}
                    </li>
                  ))}
                  {tests.running && <li className="py-2.5 text-ink-3">Đang chạy…</li>}
                </ul>
              ))}
            {view === "log" && (logs.length ? logs.map((l, i) => <LogLine key={i} log={l} onOpen={onOpen} />) : <p className="text-[14.5px] text-ink-2">Chưa có log. Trên NetSuite, phần này là 実行ログ (Execution Log).</p>)}
            {view === "data" && (Object.keys(records).length ? <pre className="border border-line bg-surface p-3 font-mono text-[12px] leading-relaxed">{JSON.stringify(records, null, 2)}</pre> : <p className="text-[14.5px] text-ink-2">Chạy một phần để xem bản ghi sau khi script xử lý. Dữ liệu mẫu nằm ở tests/du-lieu.json.</p>)}
          </div>
        </div>
      </div>
    </div>
  );
}

const firstId = (files: Files, type: string): string | undefined => {
  try {
    return (JSON.parse(files["tests/du-lieu.json"]) as { records: Record<string, { id: string }[]> }).records[type][0].id;
  } catch {
    return undefined;
  }
};

function LogLine({ log: l, onOpen }: { log: Log; onOpen: (file: string, line: number) => void }) {
  return (
    <div className="border-b border-line py-1.5 text-[13px]">
      <span className={cn("font-semibold", LEVEL[l.level] ?? "text-ink-3")}>{l.level === "FLAG" ? "CỜ" : l.level}</span> <b>{l.title}</b>
      {l.file && l.line && (
        <button type="button" className="ml-2 text-[#36677d] underline" onClick={() => onOpen(l.file!, l.line!)}>
          {l.file.split("/").pop()}:{l.line}
        </button>
      )}
      {l.details && <div className="font-mono text-[12px] break-words whitespace-pre-wrap text-ink-2">{l.details}</div>}
    </div>
  );
}
