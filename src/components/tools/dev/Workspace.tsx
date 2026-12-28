"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { btn, Page, PageHeader, Panel, Section } from "@/components/ui/page";
import { cn } from "@/lib/utils";
import { CODE_THEMES } from "@/lib/ns/code-theme";
import { NS_COLOR, NS_DEV_PATH, NS_PATH } from "@/lib/ns/meta";
import type { Files, Problem, Report, Step } from "@/lib/ns/dev/types";
import { selectClass } from "../HistoryList";
import { usePrefs, type Prefs } from "../prefs";
import { CONFLICT, nsBtn, nsRpc } from "../shared";
import { dev, parseFiles, type Project } from "./api";
import { CodeEditor } from "./CodeEditor";
import { Simulator } from "./Simulator";
import { useFolder } from "./useFolder";

const TABS = [
  ["spec", "1. Yêu cầu"],
  ["code", "2. Code"],
  ["run", "3. Chạy thử và debug"],
  ["deploy", "4. Đưa lên NetSuite"],
] as const;
type Tab = (typeof TABS)[number][0];
type Saving = "saved" | "dirty" | "saving" | "conflict" | "error";

export function Workspace({ id }: { id: string }) {
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    nsRpc<Project | null>("ns_project", { p_id: id }).then((p) => (p ? setProject(p) : setError("Không tìm thấy dự án này.")), (e: Error) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);
  if (!project)
    return (
      <Page>
        {error ? (
          <p role="alert" className="text-brand">
            {error}
          </p>
        ) : (
          <div className="skeleton h-60" role="status" aria-label="Đang tải" />
        )}
      </Page>
    );
  return <Loaded key={project.rev} initial={project} onReload={load} />;
}

async function format(file: string, text: string, p: Prefs): Promise<string> {
  const [prettier, babel, estree] = await Promise.all([import("prettier/standalone"), import("prettier/plugins/babel"), import("prettier/plugins/estree")]);
  return prettier.format(text, { parser: file.endsWith(".json") ? "json" : "babel", plugins: [babel, estree as never], tabWidth: p.tab, singleQuote: p.single, semi: p.semi, printWidth: p.width });
}

function Loaded({ initial, onReload }: { initial: Project; onReload: () => void }) {
  const [prefs, setPrefs] = usePrefs();
  const [tab, setTab] = useState<Tab>("spec");
  const [p, setP] = useState(initial);
  const [saving, setSaving] = useState<Saving>("saved");
  const [saveError, setSaveError] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [typeProblems, setTypeProblems] = useState<Problem[]>([]);
  const [active, setActive] = useState(() => Object.keys(initial.files).find((f) => /_sl\.js$/.test(f)) ?? Object.keys(initial.files)[0] ?? "");
  const [flags, setFlags] = useState<Record<string, number[]>>({});
  const [reveal, setReveal] = useState<{ file: string; line: number; at: number } | null>(null);
  const [tests, setTests] = useState<{ ok: number; total: number; files: Files } | null>(null);
  const [note, setNote] = useState("");

  /* ── Lưu ── */
  const latest = useRef(p);
  const rev = useRef(initial.rev);
  const savedAs = useRef(initial);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const save = useCallback(() => {
    queue.current = queue.current.then(async () => {
      const now = latest.current, was = savedAs.current;
      if (now.title === was.title && now.spec === was.spec && now.files === was.files) return setSaving("saved");
      setSaving("saving");
      try {
        rev.current = await nsRpc<number>("ns_save_project", { p_id: now.id, p_rev: rev.current, p_title: now.title.trim() || "Chưa đặt tên", p_spec: now.spec, p_config: now.config, p_files: now.files });
        savedAs.current = now;
        setSaving(latest.current === now ? "saved" : "dirty");
      } catch (e) {
        const m = e instanceof Error ? e.message : String(e);
        setSaveError(m);
        setSaving(m === CONFLICT ? "conflict" : "error");
      }
    });
    return queue.current;
  }, []);
  const edit = useCallback((change: (p: Project) => Project) => {
    const next = change(latest.current);
    if (next === latest.current) return;
    latest.current = next;
    setP(next);
    setSaving((s) => (s === "conflict" ? s : "dirty"));
  }, []);
  useEffect(() => {
    if (saving !== "dirty") return;
    const t = setTimeout(() => void save(), 1500);
    return () => clearTimeout(t);
  }, [p, saving, save]);
  useEffect(() => {
    if (saving === "saved") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saving]);
  const overwrite = async () => {
    const now = await nsRpc<Project | null>("ns_project", { p_id: initial.id });
    if (now) rev.current = now.rev;
    await save();
  };

  const setFiles = useCallback((patch: Files) => edit((x) => (Object.entries(patch).every(([f, t]) => x.files[f] === t) ? x : { ...x, files: { ...x.files, ...patch } })), [edit]);
  const onChange = useCallback((f: string, t: string) => setFiles({ [f]: t }), [setFiles]);
  const folder = useFolder(initial.id, p.files, setFiles);

  /* ── Soát code: máy chủ soát lỗi SuiteScript, editor soát kiểu dữ liệu ── */
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => dev.scan(p.files, p.config).then((r) => live && setReport(r), (e: Error) => live && setNote(e.message)), 500);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [p.files, p.config]);
  const problems = useMemo(() => {
    const own = report?.problems ?? [];
    const syntax = new Set(own.filter((x) => x.text.startsWith("Sai cú pháp")).map((x) => x.file));
    return [...own, ...typeProblems.filter((x) => x.file in p.files && !syntax.has(x.file))];
  }, [report, typeProblems, p.files]);
  const errors = problems.filter((x) => x.level === "error");

  const open = useCallback((file: string, line: number) => {
    setActive(file);
    setReveal({ file, line, at: Date.now() });
    setTab("code");
  }, []);
  const toggleFlag = useCallback((f: string, line: number) => setFlags((x) => ({ ...x, [f]: x[f]?.includes(line) ? x[f].filter((l) => l !== line) : [...(x[f] ?? []), line].sort((a, b) => a - b) })), []);

  const formatActive = async () => {
    try {
      const text = latest.current.files[active];
      const out = await format(active, text, prefs);
      if (latest.current.files[active] === text) setFiles({ [active]: out });
      setNote("");
    } catch {
      setNote("Chưa định dạng được vì file đang sai cú pháp. Sửa lỗi đỏ trước.");
    }
  };
  const saveNow = async () => {
    if (prefs.formatOnSave) await formatActive();
    await save();
  };

  const markStep = async (s: Step, on: boolean) => {
    const apply = (v: boolean) =>
      setP((x) => {
        const done = { ...x.done };
        if (v) done[s.id] = true;
        else delete done[s.id];
        const next = { ...x, done };
        latest.current = { ...latest.current, done };
        return next;
      });
    apply(on);
    await nsRpc("ns_mark_step", { p_id: p.id, p_step: s.id, p_on: on }).catch((e: Error) => {
      apply(!on);
      setNote(e.message);
    });
  };

  /* ── Việc tiếp theo ── */
  const steps = report?.steps ?? [];
  const nextStep = steps.find((s) => !p.done[s.id]);
  const testsFresh = tests && tests.files === p.files;
  const next: { text: string; tab: Tab; label: string } = !p.spec.trim()
    ? { text: "Dán yêu cầu vào để đối chiếu khi viết code.", tab: "spec", label: "Nhập yêu cầu" }
    : errors.length
      ? { text: `Còn ${errors.length} lỗi trong code. Bấm vào từng lỗi để tới đúng dòng.`, tab: "code", label: "Xem lỗi" }
      : !testsFresh
        ? { text: tests ? "Code vừa đổi, hãy chạy lại kiểm thử." : "Code không có lỗi. Chạy kiểm thử để xem đã đúng yêu cầu chưa.", tab: "run", label: "Chạy thử" }
        : tests.ok < tests.total
          ? { text: `${tests.total - tests.ok} kiểm thử chưa đạt.`, tab: "run", label: "Xem kết quả" }
          : nextStep
            ? { text: `Kiểm thử đạt ${tests.ok}/${tests.total}. Bước tiếp theo: ${nextStep.title}.`, tab: "deploy", label: "Làm bước này" }
            : { text: "Đã xong mọi bước.", tab: "deploy", label: "Xem lại" };
  const status = { saved: "Đã lưu", dirty: "Chưa lưu", saving: "Đang lưu…", conflict: "Có bản khác mới hơn", error: "Chưa lưu được" }[saving];

  return (
    <Page className="gap-7 sm:gap-8">
      <PageHeader
        size="md"
        crumbs={[{ label: "Công cụ", href: "/cong-cu" }, { label: "NetSuite Supporter", href: NS_PATH }, { label: "Dự án", href: NS_DEV_PATH }, { label: p.title }]}
        accent={NS_COLOR}
        eyebrow={`Dự án ${p.config.key}`}
        title={p.title}
        aside={
          <div className="flex flex-col gap-3">
            <p className="eyebrow-label">Việc tiếp theo</p>
            <p className="text-[15px] leading-relaxed">{next.text}</p>
            <button type="button" className={cn(nsBtn, btn.sm, "self-start")} onClick={() => setTab(next.tab)}>
              {next.label}
            </button>
          </div>
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" aria-pressed={tab === k} className={cn(tab === k ? nsBtn : btn.ghost, btn.sm)} onClick={() => setTab(k)}>
            {label}
            {k === "code" && errors.length > 0 && ` (${errors.length} lỗi)`}
          </button>
        ))}
        <span className={cn("ml-auto text-[13.5px]", saving === "conflict" || saving === "error" ? "text-brand" : "text-ink-3")} role="status">
          {status}
        </span>
      </div>
      {(saving === "conflict" || saving === "error") && (
        <div role="alert" className="flex flex-wrap items-center gap-3 border border-brand-muted bg-brand-soft px-4 py-3 text-[14.5px] text-brand-soft-ink">
          <span className="flex-1">{saveError}</span>
          {saving === "conflict" ? (
            <>
              <button type="button" className={cn(btn.ghost, btn.sm)} onClick={() => window.confirm("Bỏ các thay đổi chưa lưu ở đây và lấy bản mới nhất?") && onReload()}>
                Lấy bản mới nhất
              </button>
              <button type="button" className={cn(btn.ghost, btn.sm)} onClick={() => window.confirm("Ghi đè bản kia bằng nội dung đang mở ở đây?") && void overwrite().catch((e: Error) => setSaveError(e.message))}>
                Giữ bản ở đây
              </button>
            </>
          ) : (
            <button type="button" className={cn(btn.ghost, btn.sm)} onClick={() => void save()}>
              Lưu lại
            </button>
          )}
        </div>
      )}
      {note && (
        <p role="status" className="text-[14.5px] text-brand">
          {note}
        </p>
      )}

      {tab === "spec" && <SpecTab p={p} edit={edit} setFiles={setFiles} onNote={setNote} />}

      <div hidden={tab !== "code"} className="flex flex-col gap-4">
        <CodeTools prefs={prefs} setPrefs={setPrefs} onFormat={formatActive} onSave={saveNow} project={p} folder={folder} active={active} onNote={setNote} />
        <div className="grid border border-line-strong lg:grid-cols-[210px_minmax(0,1fr)]">
          <FileList files={p.files} active={active} problems={problems} configKey={p.config.key} onOpen={setActive} onAdd={(f) => (setFiles({ [f]: "" }), setActive(f))}
            onRemove={(f) => {
              if (!window.confirm(`Xóa file ${f}?`)) return;
              edit((x) => ({ ...x, files: Object.fromEntries(Object.entries(x.files).filter(([k]) => k !== f)) }));
              if (active === f) setActive(Object.keys(p.files).find((k) => k !== f) ?? "");
            }}
          />
          <div className="h-[min(72vh,680px)] min-h-[380px]">
            <CodeEditor files={p.files} active={active} prefs={prefs} problems={report?.problems ?? NONE} flags={flags} reveal={reveal} onChange={onChange} onFlag={toggleFlag} onSave={() => void saveNow()} onTypeProblems={setTypeProblems} />
          </div>
        </div>
        <p className="text-[13.5px] text-ink-3">Bấm vào lề trái cạnh số dòng, hoặc nhấn F9, để đặt cờ debug. Ctrl/⌘ + S để lưu. Rê chuột vào tên hàm để xem giải thích.</p>
        <Problems list={problems} onOpen={open} />
      </div>

      <div hidden={tab !== "run"}>
        <Simulator files={p.files} scripts={report?.scripts ?? []} config={p.config} flags={flags} onOpen={open} onTests={(r) => setTests({ ...r, files: latest.current.files })} />
      </div>

      {tab === "deploy" && <DeployTab steps={steps} done={p.done} files={p.files} blocked={errors.length} onMark={markStep} />}
    </Page>
  );
}
const NONE: Problem[] = [];

/* ───── 1. Yêu cầu ───── */
function SpecTab({ p, edit, setFiles, onNote }: { p: Project; edit: (f: (p: Project) => Project) => void; setFiles: (f: Files) => void; onNote: (s: string) => void }) {
  const [answer, setAnswer] = useState("");
  const [copied, setCopied] = useState(false);
  const found = useMemo(() => parseFiles(answer), [answer]);
  const names = Object.keys(found);
  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText((await dev.prompt(p)).text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      onNote(e instanceof Error ? e.message : String(e));
    }
  };
  const area = "w-full rounded-[10px] border border-line-strong bg-surface px-3.5 py-2.5 text-[15px] font-normal";
  return (
    <div className="flex flex-col gap-10">
      <Section title="Yêu cầu">
        <label className="flex flex-col gap-1.5 text-[14px] font-semibold">
          Tên dự án
          <input className={area} value={p.title} maxLength={160} onChange={(e) => edit((x) => ({ ...x, title: e.target.value }))} />
        </label>
        <label className="flex flex-col gap-1.5 text-[14px] font-semibold">
          Nội dung yêu cầu
          <textarea className={cn(area, "min-h-[320px] leading-relaxed")} value={p.spec} maxLength={60000} onChange={(e) => edit((x) => ({ ...x, spec: e.target.value }))} />
        </label>
      </Section>
      <Section title="Nhờ AI viết phần còn lại">
        <p className="max-w-[72ch] text-ink-2">
          Mẫu chỉ là điểm bắt đầu. Khi yêu cầu khác mẫu, copy đề bài này dán vào Claude, rồi dán câu trả lời về đây. Đề bài gồm yêu cầu, quy tắc viết code và toàn bộ file của dự án, nên hãy bỏ thông tin của khách hàng
          trước.
        </p>
        <button type="button" className={cn(nsBtn, btn.sm, "self-start")} onClick={copyPrompt}>
          {copied ? "Đã copy" : "Copy đề bài cho AI"}
        </button>
        <label className="flex flex-col gap-1.5 text-[14px] font-semibold">
          Dán câu trả lời của AI
          <textarea className={cn(area, "min-h-[120px] font-mono !text-[13px]")} value={answer} onChange={(e) => setAnswer(e.target.value)} />
        </label>
        {answer.trim() &&
          (names.length ? (
            <div className="flex flex-wrap items-center gap-3 text-[14.5px]">
              <span>
                Tìm thấy {names.length} file: {names.map((f) => `${f}${f in p.files ? "" : " (mới)"}`).join(", ")}
              </span>
              <button
                type="button"
                className={cn(btn.ghost, btn.sm)}
                onClick={() => {
                  if (!window.confirm(`Thay nội dung ${names.length} file bằng bản của AI?`)) return;
                  setFiles(found);
                  setAnswer("");
                }}
              >
                Đưa vào dự án
              </button>
            </div>
          ) : (
            <p className="text-[14.5px] text-brand">Không thấy file nào. Câu trả lời cần có dòng “=== FILE: src/ten_file.js ===” và “=== END ===”.</p>
          ))}
      </Section>
    </div>
  );
}

/* ───── 2. Code ───── */
function CodeTools({ prefs, setPrefs, onFormat, onSave, project, folder, active, onNote }: {
  prefs: Prefs;
  setPrefs: (p: Partial<Prefs>) => void;
  onFormat: () => void;
  onSave: () => void;
  project: Project;
  folder: ReturnType<typeof useFolder>;
  active: string;
  onNote: (s: string) => void;
}) {
  const [canLink, setCanLink] = useState(false);
  const pathKey = `ns-folder-path:${project.id}`;
  const [path, setPath] = useState("");
  useEffect(() => {
    // Chỉ đọc được sau khi trang đã chạy trong trình duyệt
    const t = setTimeout(() => {
      setCanLink(!!window.showDirectoryPicker);
      setPath(localStorage.getItem(pathKey) ?? "");
    });
    return () => clearTimeout(t);
  }, [pathKey]);
  const run = (f: () => Promise<unknown>) => () => void f().then(() => onNote(""), (e: Error) => e.name !== "AbortError" && onNote(e.message));
  const num = (k: "font" | "tab" | "width", label: string, min: number, max: number) => (
    <label className="flex items-center justify-between gap-3">
      {label}
      <input type="number" min={min} max={max} value={prefs[k]} className={cn(selectClass, "w-20")} onChange={(e) => +e.target.value >= min && +e.target.value <= max && setPrefs({ [k]: +e.target.value })} />
    </label>
  );
  const flag = (k: "formatOnSave" | "single" | "semi", label: string) => (
    <label className="flex items-center gap-2.5">
      <input type="checkbox" className="h-4 w-4 accent-[#36677d]" checked={prefs[k]} onChange={(e) => setPrefs({ [k]: e.target.checked })} />
      {label}
    </label>
  );
  const clean = path.trim().replace(/^"|"$/g, "").replace(/\\/g, "/").replace(/\/$/, "");
  const link = (f: string) => `vscode://file${clean.startsWith("/") ? "" : "/"}${encodeURI(clean)}${f && `/${f}`}`;
  const download = async () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(await dev.zip(project.files, project.config, prefs));
    a.download = `${project.config.key}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start gap-2.5">
        <button type="button" className={cn(nsBtn, btn.sm)} onClick={onSave}>
          Lưu
        </button>
        <button type="button" className={cn(btn.ghost, btn.sm)} onClick={onFormat}>
          Định dạng code
        </button>
        <select aria-label="Màu code" value={prefs.theme} onChange={(e) => setPrefs({ theme: e.target.value })} className={selectClass}>
          {Object.entries(CODE_THEMES).map(([k, [name]]) => (
            <option key={k} value={k}>
              {name}
            </option>
          ))}
        </select>
        <details className="panel px-3.5 py-1.5 text-[14px]">
          <summary className="cursor-pointer font-semibold">Cài đặt editor</summary>
          <div className="flex flex-col gap-2.5 py-3">
            {flag("formatOnSave", "Tự định dạng khi lưu")}
            {flag("single", "Dùng nháy đơn")}
            {flag("semi", "Thêm dấu chấm phẩy")}
            {num("tab", "Số khoảng trắng thụt đầu dòng", 1, 8)}
            {num("width", "Độ dài tối đa một dòng", 60, 200)}
            {num("font", "Cỡ chữ", 10, 24)}
          </div>
        </details>
        <details className="panel min-w-0 px-3.5 py-1.5 text-[14px]" open={folder.state === "ask" || folder.conflicts.length > 0 || undefined}>
          <summary className="cursor-pointer font-semibold">
            VS Code{folder.state === "on" && ` · đang nối với ${folder.name}`}
            {folder.state === "ask" && " · cần cho phép lại"}
          </summary>
          <div className="flex max-w-[560px] flex-col gap-3 py-3 leading-relaxed text-ink-2">
            {folder.state === "none" &&
              (canLink ? (
                <>
                  <p>Chọn một thư mục trống trên máy. Code được chép vào đó và đồng bộ hai chiều trong lúc trang này mở: sửa bên nào cũng được.</p>
                  <button type="button" className={cn(nsBtn, btn.sm, "self-start")} onClick={run(() => folder.connect(async () => (await dev.scaffold(prefs)).files))}>
                    Chọn thư mục
                  </button>
                </>
              ) : (
                <p>Trình duyệt này không nối được thư mục trên máy. Dùng Chrome hoặc Edge trên máy tính, hoặc tải zip rồi mở bằng VS Code (không đồng bộ).</p>
              ))}
            {folder.state === "ask" && (
              <button type="button" className={cn(nsBtn, btn.sm, "self-start")} onClick={run(folder.resume)}>
                Cho phép lại thư mục {folder.name}
              </button>
            )}
            {folder.state === "error" && <p className="text-brand">Không đọc được thư mục {folder.name}: {folder.error}</p>}
            {folder.conflicts.length > 0 && (
              <div role="alert" className="flex flex-col gap-2">
                <p className="text-brand">Hai bên cùng sửa: {folder.conflicts.join(", ")}. Giữ bản nào?</p>
                <div className="flex gap-2">
                  <button type="button" className={cn(btn.ghost, btn.sm)} onClick={run(() => folder.resolve("app"))}>
                    Bản trên LeoEdu
                  </button>
                  <button type="button" className={cn(btn.ghost, btn.sm)} onClick={run(() => folder.resolve("disk"))}>
                    Bản trong VS Code
                  </button>
                </div>
              </div>
            )}
            {(folder.state === "on" || folder.state === "error") && (
              <>
                <label className="flex flex-col gap-1">
                  Đường dẫn đầy đủ của thư mục (trình duyệt không cho trang web tự đọc)
                  <input
                    className={cn(selectClass, "w-full")}
                    value={path}
                    placeholder="C:\dev\cust_upd hoặc /Users/ten/dev/cust_upd"
                    onChange={(e) => {
                      setPath(e.target.value);
                      localStorage.setItem(pathKey, e.target.value);
                    }}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  {clean && (
                    <>
                      <a className={cn(nsBtn, btn.sm)} href={link("")}>
                        Mở dự án trong VS Code
                      </a>
                      <a className={cn(btn.ghost, btn.sm)} href={link(active)}>
                        Mở file đang xem
                      </a>
                    </>
                  )}
                  <button type="button" className={cn(btn.ghost, btn.sm)} onClick={run(folder.disconnect)}>
                    Ngừng nối
                  </button>
                </div>
                <p>
                  Lần đầu mở, chạy <code>npm install</code> trong thư mục để VS Code gợi ý được SuiteScript.
                </p>
              </>
            )}
            <button type="button" className={cn(btn.ghost, btn.sm, "self-start")} onClick={run(download)}>
              Tải zip cả dự án
            </button>
          </div>
        </details>
      </div>
    </div>
  );
}

function FileList({ files, active, problems, configKey, onOpen, onAdd, onRemove }: {
  files: Files;
  active: string;
  problems: Problem[];
  configKey: string;
  onOpen: (f: string) => void;
  onAdd: (f: string) => void;
  onRemove: (f: string) => void;
}) {
  const add = () => {
    const name = window.prompt("Tên file mới, ví dụ src/" + configKey + "_ue.js", `src/${configKey}_`)?.trim();
    if (!name) return;
    if (!/^(src|tests)\/[\w./-]+\.(js|json)$/.test(name) || name.includes("..")) return window.alert("Tên file phải nằm trong src/ hoặc tests/ và kết thúc bằng .js hoặc .json.");
    if (name in files) return window.alert("Đã có file này.");
    onAdd(name);
  };
  return (
    <div className="flex flex-col gap-1 border-b border-line-strong p-2 lg:border-r lg:border-b-0">
      {Object.keys(files)
        .sort()
        .map((f) => {
          const n = problems.filter((x) => x.file === f && x.level === "error").length;
          return (
            <div key={f} className={cn("flex items-center rounded-md", f === active && "bg-surface-2")}>
              <button type="button" aria-current={f === active} className={cn("min-w-0 flex-1 px-2.5 py-1.5 text-left text-[13.5px] break-all", f === active && "font-semibold")} onClick={() => onOpen(f)}>
                {f}
                {n > 0 && <span className="ml-1.5 text-brand">{n} lỗi</span>}
              </button>
              {f === active && Object.keys(files).length > 1 && (
                <button type="button" aria-label={`Xóa ${f}`} title="Xóa file" className="px-2 py-1 text-ink-3 hover:text-brand" onClick={() => onRemove(f)}>
                  ✕
                </button>
              )}
            </div>
          );
        })}
      <button type="button" className="px-2.5 py-1.5 text-left text-[13.5px] text-ink-3 hover:text-ink" onClick={add}>
        + Thêm file
      </button>
    </div>
  );
}

function Problems({ list, onOpen }: { list: Problem[]; onOpen: (f: string, l: number) => void }) {
  return (
    <Section title="Soát code" action={<span className="text-ink-3 tabular-nums">{list.length}</span>}>
      {list.length === 0 && <p className="text-ink-2">Không thấy lỗi nào. Soát tự động không thay được việc chạy thử.</p>}
      <ul className="flex flex-col">
        {list.map((p, i) => (
          <li key={i} className="border-b border-line py-2.5 text-[14.5px]">
            <button type="button" className="text-left" onClick={() => onOpen(p.file, p.line)}>
              <b className={p.level === "error" ? "text-brand" : "text-[#8a5600]"}>{p.level === "error" ? "Lỗi" : "Lưu ý"}</b> <span className="font-semibold">{p.text}</span>{" "}
              <span className="text-[#36677d] underline">
                {p.file}:{p.line}
              </span>
            </button>
            <p className="text-ink-2">{p.help}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* ───── 4. Đưa lên NetSuite ───── */
function DeployTab({ steps, done, files, blocked, onMark }: { steps: Step[]; done: Record<string, boolean>; files: Files; blocked: number; onMark: (s: Step, on: boolean) => void }) {
  const groups = [...new Set(steps.map((s) => s.group))];
  const finished = steps.filter((s) => done[s.id]).length;
  const save = (f: string) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([files[f]], { type: "text/javascript" }));
    a.download = f.split("/").pop()!;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <div className="flex flex-col gap-10">
      <p className="max-w-[72ch] text-ink-2">
        Các bước này lấy từ chính code của dự án, đổi code thì các bước đổi theo. Đã làm {finished}/{steps.length}. Trên NetSuite, mở tab Dự án trong khung công cụ để xem các bước này ngay cạnh màn hình.
        {blocked > 0 && <b className="text-brand"> Code còn {blocked} lỗi, nên sửa xong rồi hãy tải lên.</b>}
      </p>
      {groups.map((g) => (
        <Section key={g} title={g}>
          <ol className="flex flex-col gap-3">
            {steps
              .filter((s) => s.group === g)
              .map((s) => (
                <Panel as="li" key={s.id} className={cn("flex gap-3 px-4 py-4", done[s.id] && "opacity-65")}>
                  <input type="checkbox" aria-label={`Đã xong: ${s.title}`} className="mt-1 h-[18px] w-[18px] shrink-0 accent-[#36677d]" checked={!!done[s.id]} onChange={(e) => onMark(s, e.target.checked)} />
                  <div className="flex min-w-0 flex-1 flex-col gap-2 text-[15px]">
                    <h3 className="font-semibold break-words">{s.title}</h3>
                    {s.menu && <p className="text-[14px] text-ink-3">{s.menu}</p>}
                    {s.body.map((b) => (
                      <p key={b} className="text-ink-2">
                        {b}
                      </p>
                    ))}
                    {s.copy?.map(([label, value]) => <CopyRow key={label} label={label} value={value} />)}
                    {s.file && (
                      <button type="button" className={cn(btn.ghost, btn.sm, "self-start")} onClick={() => save(s.file!)}>
                        Tải {s.file.split("/").pop()}
                      </button>
                    )}
                  </div>
                </Panel>
              ))}
          </ol>
        </Section>
      ))}
    </div>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [ok, setOk] = useState(false);
  return (
    <p className="flex flex-wrap items-center gap-2.5 text-[14px]">
      <span className="text-ink-3">{label}</span>
      <code className="rounded bg-surface-2 px-2 py-0.5 text-[13px] break-all">{value}</code>
      <button
        type="button"
        className="font-semibold text-[#36677d] underline"
        onClick={() =>
          void navigator.clipboard.writeText(value).then(() => {
            setOk(true);
            setTimeout(() => setOk(false), 1500);
          })
        }
      >
        {ok ? "Đã copy" : "Copy"}
      </button>
    </p>
  );
}
