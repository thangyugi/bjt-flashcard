"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/hooks/useAuth";
import { btn, Page, PageHeader, Panel, Section } from "@/components/ui/page";
import { cn } from "@/lib/utils";
import { CODE_THEMES, codeThemeCss, paintCode } from "@/lib/ns/code-theme";
import { NS_COLOR, NS_PATH } from "@/lib/ns/meta";
import { HistoryList, PAGE, selectClass, type NsEvent } from "./HistoryList";
import { nsRpc, when } from "./shared";

interface Snippet {
  id: string;
  title: string;
  script_type: string;
  entry: string;
  code: string;
  created_at: string;
}
interface Prefs {
  log_on: boolean;
  log_docs: boolean;
}

export function NsHistory() {
  const { user } = useAuth();
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [version, setVersion] = useState(0); // tăng lên để tải lại lịch sử
  const [snippets, setSnippets] = useState<Snippet[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const fetchPage = useCallback((action: string, before: number | null) => nsRpc<NsEvent[]>("ns_my_history", { p_before: before, p_action: action || null, p_limit: PAGE }), []);
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));

  useEffect(() => {
    if (!user) return;
    nsRpc<Prefs | null>("ns_my_log_prefs").then(setPrefs, fail);
    nsRpc<Snippet[]>("ns_my_snippets").then(setSnippets, fail);
  }, [user]);

  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };
  const savePrefs = (next: Prefs) =>
    act(async () => {
      await nsRpc("ns_set_log_prefs", { p_on: next.log_on, p_docs: next.log_docs });
      setPrefs(next);
      setVersion((v) => v + 1);
    });
  const clear = () =>
    window.confirm("Xóa toàn bộ lịch sử thao tác của bạn? Không khôi phục lại được.") &&
    act(async () => {
      await nsRpc("ns_clear_history");
      setVersion((v) => v + 1);
    });
  const removeSnippet = (s: Snippet) =>
    window.confirm(`Xóa “${s.title}”?`) &&
    act(async () => {
      await nsRpc("ns_delete_snippet", { p_id: s.id });
      setSnippets((list) => list && list.filter((x) => x.id !== s.id));
    });

  return (
    <Page>
      <PageHeader
        size="md"
        crumbs={[{ label: "Công cụ", href: "/cong-cu" }, { label: "NetSuite Supporter", href: NS_PATH }, { label: "Lịch sử" }]}
        accent={NS_COLOR}
        eyebrow="NetSuite Supporter"
        title="Lịch sử và code đã lưu"
        lead="Bạn và quản trị viên xem được lịch sử; code đã lưu chỉ bạn xem được. Lịch sử nằm trong LeoEdu, không ghi gì vào NetSuite, và tự xóa sau 180 ngày."
      />
      {error && (
        <p role="alert" className="border border-brand-muted bg-brand-soft px-4 py-3 text-[14.5px] text-brand-soft-ink">
          {error}
        </p>
      )}
      {prefs && (
        <Section title="Lựa chọn lưu">
          <div className="flex flex-col gap-4">
            <Check
              checked={prefs.log_on}
              disabled={busy}
              onChange={(log_on) => savePrefs({ ...prefs, log_on })}
              title="Lưu lịch sử thao tác"
              text="Gồm tên thao tác, thời gian, loại record, loại script và field ID. Không có giá trị field, tên khách hay mã hàng."
            />
            <Check
              checked={prefs.log_docs}
              disabled={busy || !prefs.log_on}
              onChange={(log_docs) => savePrefs({ ...prefs, log_docs })}
              title="Lưu cả số đơn SO/PO"
              text="Số đơn là dữ liệu của khách hàng, chỉ bật khi dự án cho phép; quản trị viên cũng xem được. Tắt đi thì các số đơn đã lưu bị xóa. Khi vừa bật, hãy đóng rồi mở lại khung công cụ."
            />
          </div>
        </Section>
      )}
      {user && (
        <HistoryList
          key={version}
          fetchPage={fetchPage}
          empty="Chưa có thao tác nào. Bật công cụ và quét một màn hình NetSuite để bắt đầu."
          after={
            <button type="button" className={cn(btn.ghost, btn.sm, "!text-brand")} disabled={busy} onClick={clear}>
              Xóa lịch sử của tôi
            </button>
          }
        />
      )}
      {snippets && <Snippets list={snippets} busy={busy} onRemove={removeSnippet} />}
    </Page>
  );
}

const THEME_KEY = "ns-code-theme";
const onTheme = (fn: () => void) => {
  window.addEventListener("storage", fn);
  return () => window.removeEventListener("storage", fn);
};
const savedTheme = () => {
  try {
    return localStorage.getItem(THEME_KEY) ?? "leoedu";
  } catch {
    return "leoedu";
  }
};
const setTheme = (id: string) => {
  try {
    localStorage.setItem(THEME_KEY, id);
  } catch {}
  window.dispatchEvent(new Event("storage"));
};

function Snippets({ list, busy, onRemove }: { list: Snippet[]; busy: boolean; onRemove: (s: Snippet) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const theme = useSyncExternalStore(onTheme, savedTheme, () => "leoedu");
  useEffect(() => paintCode(box.current!.querySelectorAll("pre")), [list]);
  return (
    <Section title="Code đã lưu" action={<span className="text-ink-3 tabular-nums">{list.length}</span>}>
      <style>{codeThemeCss(theme)}</style>
      {list.length === 0 ? (
        <p className="text-ink-2">Chưa có đoạn nào. Trong tab Sinh code của công cụ, bấm “Lưu vào LeoEdu”.</p>
      ) : (
        <label className="flex items-center gap-2.5 text-[14px] text-ink-2">
          Màu code
          <select value={theme} onChange={(e) => setTheme(e.target.value)} className={selectClass}>
            {Object.entries(CODE_THEMES).map(([id, [name]]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div ref={box} className="flex flex-col gap-3">
        {list.map((s) => (
          <SnippetItem key={s.id} snippet={s} busy={busy} onRemove={() => onRemove(s)} />
        ))}
      </div>
    </Section>
  );
}

function Check({ checked, disabled, onChange, title, text }: { checked: boolean; disabled: boolean; onChange: (v: boolean) => void; title: string; text: string }) {
  return (
    <label className={cn("flex max-w-[72ch] gap-3", disabled && "opacity-60")}>
      <input type="checkbox" className="mt-1 h-[18px] w-[18px] shrink-0 accent-[#36677d]" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-[14.5px] leading-relaxed text-ink-2">{text}</span>
      </span>
    </label>
  );
}

function SnippetItem({ snippet: s, busy, onRemove }: { snippet: Snippet; busy: boolean; onRemove: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(s.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <Panel className="flex flex-col gap-3 px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold break-words">{s.title}</h3>
          <p className="text-[13.5px] text-ink-3">
            {[s.script_type, s.entry].filter(Boolean).join(" · ")} · {when(s.created_at)}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className={cn(btn.ghost, btn.sm)} onClick={copy}>
            {copied ? "Đã copy" : "Copy"}
          </button>
          <button type="button" className={cn(btn.ghost, btn.sm, "!text-brand")} disabled={busy} onClick={onRemove}>
            Xóa
          </button>
        </div>
      </div>
      <details>
        <summary className="cursor-pointer text-[14.5px] font-medium text-ink-2">Xem code</summary>
        <pre className="mt-3 max-h-[420px] overflow-auto border border-[var(--code-line)] bg-[var(--code-bg)] p-3 text-[var(--code-ink)] font-mono text-[12.5px] leading-relaxed">{s.code}</pre>
      </details>
    </Panel>
  );
}
