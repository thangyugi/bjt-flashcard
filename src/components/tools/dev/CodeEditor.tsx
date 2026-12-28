"use client";

import { useEffect, useRef, useState } from "react";
import type * as Monaco from "monaco-editor";
import { CODE_THEMES } from "@/lib/ns/code-theme";
import type { Files, Problem } from "@/lib/ns/dev/types";
import type { Prefs } from "../prefs";
import { dev } from "./api";

type M = typeof Monaco;
const uri = (m: M, file: string) => m.Uri.parse(`file:///project/${file}`);

/** Sai cú pháp (mã 1xxx) và tên chưa khai báo thì chắc chắn hỏng khi chạy; lệch kiểu dữ liệu thì chỉ nên xem lại */
const isError = (code: Monaco.editor.IMarker["code"]) => {
  const n = Number(typeof code === "object" ? code.value : code);
  return n < 2000 || [2304, 2448, 2451, 2552, 2588].includes(n);
};

/** Worker nạp code không đồng bộ; Monaco gửi tin ngay khi có worker nên tin đầu có thể mất nếu không chờ */
const ready = (w: Worker) => new Promise<Worker>((ok, no) => {
  w.addEventListener("message", () => ok(w), { once: true });
  w.addEventListener("error", () => no(new Error("Không tải được bộ kiểm tra code.")), { once: true });
});

let loading: Promise<M> | null = null;
/** Monaco là editor bên trong VS Code. Chỉ tải khi mở dự án. */
function loadMonaco(): Promise<M> {
  return (loading ??= (async () => {
    window.MonacoEnvironment = {
      getWorker: (_id, label) =>
        ready(
          label === "typescript" || label === "javascript"
            ? new Worker(new URL("./workers/ts.ts", import.meta.url), { type: "module" })
            : new Worker(new URL("./workers/editor.ts", import.meta.url), { type: "module" })
        ),
    };
    const [m, types, { define }] = await Promise.all([import("monaco-editor"), fetch("/ns/types.json").then((r) => (r.ok ? (r.json() as Promise<Files>) : {})), dev.tools()]);
    m.json.jsonDefaults.setModeConfiguration({ tokens: true }); // lỗi JSON do máy chủ soát
    const js = m.typescript.javascriptDefaults;
    js.setCompilerOptions({
      target: m.typescript.ScriptTarget.ESNext,
      module: m.typescript.ModuleKind.AMD,
      moduleResolution: m.typescript.ModuleResolutionKind.NodeJs,
      allowJs: true,
      checkJs: true,
      strict: false,
      noImplicitAny: false,
      allowNonTsExtensions: true,
      lib: ["esnext", "dom"],
    });
    js.setDiagnosticsOptions({ noSemanticValidation: false, noSyntaxValidation: false, noSuggestionDiagnostics: true });
    js.setEagerModelSync(true);
    js.setExtraLibs([
      ...Object.entries(types as Files).map(([f, content]) => ({ content, filePath: `file:///node_modules/${f}` })),
      { content: define, filePath: "file:///project/types/define.d.ts" },
      { content: "declare function test(name: string, run: (t: any) => void | Promise<void>): void;", filePath: "file:///project/types/test.d.ts" },
    ]);
    for (const [id, [, bg, line, ink, comment, string, keyword, number, call]] of Object.entries(CODE_THEMES)) {
      const dark = parseInt(bg.slice(1, 3), 16) < 128;
      const hex = (c: string) => c.slice(1);
      m.editor.defineTheme(`ns-${id}`, {
        base: dark ? "vs-dark" : "vs",
        inherit: true,
        rules: [
          { token: "", foreground: hex(ink) },
          { token: "comment", foreground: hex(comment) },
          { token: "string", foreground: hex(string) },
          { token: "keyword", foreground: hex(keyword) },
          { token: "number", foreground: hex(number) },
          { token: "type", foreground: hex(call) },
        ],
        colors: { "editor.background": bg, "editor.foreground": ink, "editorLineNumber.foreground": comment, "editorGutter.background": bg, "editorWidget.background": bg, "editorWidget.border": line, "editor.lineHighlightBorder": line },
      });
    }
    return m;
  })().catch((e) => {
    loading = null;
    throw e;
  }));
}

interface Props {
  files: Files;
  active: string;
  prefs: Prefs;
  problems: Problem[];
  flags: Record<string, number[]>;
  reveal: { file: string; line: number; at: number } | null;
  onChange: (file: string, text: string) => void;
  onFlag: (file: string, line: number) => void;
  onSave: () => void;
  /** Lỗi kiểu dữ liệu / biến chưa khai báo do TypeScript trong editor tìm ra */
  onTypeProblems: (p: Problem[]) => void;
}

export function CodeEditor(props: Props) {
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const editor = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const marks = useRef<Monaco.editor.IEditorDecorationsCollection | null>(null);
  const views = useRef(new Map<string, Monaco.editor.ICodeEditorViewState | null>());
  const typed = useRef<string[]>([]); // vài bản gần nhất do chính editor gửi ra
  const [m, setM] = useState<M | null>(null);
  const [error, setError] = useState("");
  const { files, active, prefs, problems, flags, reveal } = props;

  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    let live = true;
    const subs: Monaco.IDisposable[] = [];
    loadMonaco().then(
      (mod) => {
        if (!live || !box.current) return;
        const ed = mod.editor.create(box.current, { model: null, automaticLayout: true, glyphMargin: true, minimap: { enabled: false }, scrollBeyondLastLine: false, fixedOverflowWidgets: true, tabSize: 2, renderLineHighlight: "all" });
        editor.current = ed;
        marks.current = ed.createDecorationsCollection();
        ed.addCommand(mod.KeyMod.CtrlCmd | mod.KeyCode.KeyS, () => latest.current.onSave());
        ed.addCommand(mod.KeyCode.F9, () => latest.current.onFlag(latest.current.active, ed.getPosition()?.lineNumber ?? 1));
        subs.push(
          ed.onMouseDown((e) => {
            if (e.target.type === mod.editor.MouseTargetType.GUTTER_GLYPH_MARGIN && e.target.position) latest.current.onFlag(latest.current.active, e.target.position.lineNumber);
          }),
          ed.onDidChangeModelContent(() => {
            const model = ed.getModel();
            if (!model) return;
            const text = model.getValue();
            typed.current = [...typed.current.slice(-30), text];
            latest.current.onChange(model.uri.path.slice(9), text);
          }),
          mod.editor.onDidChangeMarkers(() => {
            const found = mod.editor.getModelMarkers({}).filter((x) => x.owner === "javascript" && x.severity >= mod.MarkerSeverity.Warning);
            latest.current.onTypeProblems(
              found.map((x) => ({ file: x.resource.path.replace(/^\/project\//, ""), line: x.startLineNumber, level: isError(x.code) ? "error" : "warning", text: x.message.split("\n")[0], help: "Editor kiểm tra theo kiểu dữ liệu của SuiteScript. Rê chuột vào chỗ gạch chân để xem chi tiết." }))
            );
          })
        );
        setM(() => mod);
      },
      (e: Error) => live && setError(e.message)
    );
    const saved = views.current;
    return () => {
      live = false;
      subs.forEach((s) => s.dispose());
      editor.current?.dispose();
      editor.current = null;
      saved.clear();
      void loading?.then((mod) => mod.editor.getModels().forEach((x) => x.dispose())).catch(() => {});
    };
  }, []);

  // Nội dung các file → model (kể cả khi đổi từ VS Code hay dán vào)
  useEffect(() => {
    if (!m) return;
    for (const model of m.editor.getModels()) if (model.uri.path.startsWith("/project/") && !(model.uri.path.slice(9) in files) && !model.uri.path.endsWith(".d.ts")) model.dispose();
    for (const [f, text] of Object.entries(files)) {
      const model = m.editor.getModel(uri(m, f));
      if (!model) m.editor.createModel(text, f.endsWith(".json") ? "json" : "javascript", uri(m, f));
      // Gõ nhanh: React có thể đưa về bản cũ hơn vài phím, không được chép đè lên chữ mới gõ
      else if (model.getValue() !== text && !typed.current.includes(text)) model.pushEditOperations([], [{ range: model.getFullModelRange(), text }], () => null);
    }
  }, [m, files]);

  useEffect(() => {
    const ed = editor.current;
    const model = m?.editor.getModel(uri(m, active));
    if (!m || !ed || !model || ed.getModel() === model) return;
    const prev = ed.getModel();
    if (prev) views.current.set(prev.uri.path, ed.saveViewState());
    ed.setModel(model);
    ed.restoreViewState(views.current.get(model.uri.path) ?? null);
  }, [m, active, files]);

  useEffect(() => {
    m?.editor.setTheme(`ns-${prefs.theme}`);
    editor.current?.updateOptions({ fontSize: prefs.font, tabSize: prefs.tab });
  }, [m, prefs]);

  useEffect(() => {
    if (!m) return;
    for (const f of Object.keys(files)) {
      const model = m.editor.getModel(uri(m, f));
      if (!model) continue;
      const list = problems.filter((p) => p.file === f);
      m.editor.setModelMarkers(model, "suitescript", list.map((p) => {
        const line = Math.min(p.line, model.getLineCount());
        return { startLineNumber: line, endLineNumber: line, startColumn: model.getLineFirstNonWhitespaceColumn(line) || 1, endColumn: model.getLineMaxColumn(line), message: `${p.text}\n${p.help}`, severity: p.level === "error" ? m.MarkerSeverity.Error : m.MarkerSeverity.Warning };
      }));
    }
  }, [m, files, problems]);

  useEffect(() => {
    if (!m) return;
    marks.current?.set((flags[active] ?? []).map((l) => ({ range: new m.Range(l, 1, l, 1), options: { glyphMarginClassName: "ns-flag", glyphMarginHoverMessage: { value: "Cờ debug. Bấm để bỏ." }, isWholeLine: true, className: "ns-flag-line" } })));
  }, [m, flags, active]);

  useEffect(() => {
    if (!m || !reveal || reveal.file !== active) return;
    editor.current?.revealLineInCenter(reveal.line);
    editor.current?.setPosition({ lineNumber: reveal.line, column: 1 });
    editor.current?.focus();
  }, [m, reveal, active]);

  return (
    <div className="relative h-full min-h-0">
      <div ref={box} className="absolute inset-0" />
      {!m && <p className="p-4 text-[14px] text-ink-3">{error ? `Không tải được editor: ${error}` : "Đang tải editor…"}</p>}
    </div>
  );
}
