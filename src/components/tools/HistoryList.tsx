"use client";

import { useEffect, useState, type ReactNode } from "react";
import { btn, Section } from "@/components/ui/page";
import { cn } from "@/lib/utils";
import { when } from "./shared";

export interface NsEvent {
  id: number;
  at: string;
  action: string;
  who?: string;
  detail: { record?: string; script?: string; entry?: string; button?: string; count?: number; fields?: string[]; doc?: string };
}
const ACTIONS: Record<string, string> = {
  scan: "Quét màn hình",
  copy_fields: "Copy bảng field",
  open_xml: "Mở XML của record",
  deployments: "Tìm script đang deploy",
  analyze: "Phân tích code",
  generate: "Sinh code",
  scripts: "Xem danh sách script",
  view_script: "Xem code của script",
  convert: "Chuyển sang 2.1",
  advanced: "Tính năng nâng cao",
  order: "Đọc đơn hàng",
  go: "Đến chỗ làm",
  crawl: "Quét danh sách nhiều trang",
  copy_json: "Copy danh sách JSON",
  export_csv: "Tải danh sách CSV",
};
const RECORDS: Record<string, string> = { SalesOrd: "SO 注文書", PurchOrd: "PO 発注書" };
export const PAGE = 50;

function describe({ action, detail: d }: NsEvent) {
  const unit = action === "scan" ? "field" : action === "scripts" ? "script" : "dòng";
  return [
    d.doc,
    d.record && (RECORDS[d.record] ?? d.record),
    [d.script, d.entry].filter(Boolean).join(" · "),
    d.button && (action === "advanced" ? d.button : `nút ${d.button}`),
    d.count !== undefined && `${d.count.toLocaleString("vi-VN")} ${unit}`,
    d.fields?.length && d.fields.join(", "),
  ]
    .filter(Boolean)
    .join(" · ");
}

export const selectClass = "h-9 max-w-full rounded-lg border border-line-strong bg-surface px-2.5 text-[14px]";

/** Danh sách thao tác, có lọc và xem thêm. fetchPage phải được useCallback; đổi fetchPage là tải lại từ đầu. */
export function HistoryList({
  fetchPage,
  empty,
  before,
  after,
}: {
  fetchPage: (action: string, before: number | null) => Promise<NsEvent[]>;
  empty: string;
  before?: ReactNode;
  after?: ReactNode;
}) {
  const [filter, setFilter] = useState("");
  const [events, setEvents] = useState<NsEvent[] | null>(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true; // đổi bộ lọc nhanh: bỏ kết quả của lần lọc trước
    fetchPage(filter, null).then(
      (rows) => {
        if (!live) return;
        setEvents(rows);
        setMore(rows.length === PAGE);
        setError("");
      },
      (e: Error) => live && setError(e.message)
    );
    return () => {
      live = false;
    };
  }, [filter, fetchPage]);

  const loadMore = async () => {
    setBusy(true);
    try {
      const rows = await fetchPage(filter, events!.at(-1)!.id);
      setEvents([...events!, ...rows]);
      setMore(rows.length === PAGE);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Thao tác">
      <div className="flex flex-wrap items-center gap-2.5">
        {before}
        <select aria-label="Lọc theo thao tác" value={filter} onChange={(e) => setFilter(e.target.value)} className={selectClass}>
          <option value="">Tất cả thao tác</option>
          {Object.entries(ACTIONS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        {after}
      </div>
      {error && (
        <p role="alert" className="text-brand">
          {error}
        </p>
      )}
      {!events ? (
        !error && <div className="skeleton h-32" role="status" aria-label="Đang tải" />
      ) : events.length === 0 ? (
        <p className="text-ink-2">{filter ? "Không có thao tác nào thuộc loại này." : empty}</p>
      ) : (
        <>
          <ol className="flex flex-col">
            {events.map((e) => (
              <li
                key={e.id}
                className={cn(
                  "grid gap-x-6 gap-y-0.5 border-b border-line py-3 first:pt-0",
                  e.who ? "md:grid-cols-[150px_190px_210px_minmax(0,1fr)]" : "md:grid-cols-[150px_210px_minmax(0,1fr)]"
                )}
              >
                <time dateTime={e.at} className="text-[13.5px] text-ink-3 tabular-nums">
                  {when(e.at)}
                </time>
                {e.who && <span className="min-w-0 text-[14.5px] break-words">{e.who}</span>}
                <span className="font-semibold">{ACTIONS[e.action] ?? e.action}</span>
                <span className="min-w-0 text-[14.5px] break-words text-ink-2">{describe(e)}</span>
              </li>
            ))}
          </ol>
          {more && (
            <button type="button" className={cn(btn.ghost, "self-start")} disabled={busy} onClick={loadMore}>
              Xem thêm
            </button>
          )}
        </>
      )}
    </Section>
  );
}
