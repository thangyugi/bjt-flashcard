"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { btn, Page, PageHeader, Panel, Section } from "@/components/ui/page";
import { cn } from "@/lib/utils";
import { NS_COLOR, NS_PATH } from "@/lib/ns/meta";
import { HistoryList, PAGE, selectClass, type NsEvent } from "./HistoryList";
import { nsBtn, nsRpc, when } from "./shared";

interface Row {
  user_id: string;
  email: string;
  name: string | null;
  status: "pending" | "approved" | "revoked";
  note: string | null;
  device_limit: number | null;
  requested_at: string;
  decided_at: string | null;
  devices: number;
  last_seen_at: string | null;
  log_on: boolean;
  actions_30d: number;
  last_action_at: string | null;
}
const GROUPS = [
  { status: "pending", title: "Chờ duyệt", empty: "Không có yêu cầu nào đang chờ." },
  { status: "approved", title: "Được phép", empty: "Chưa có tài khoản nào." },
  { status: "revoked", title: "Đã thu hồi", empty: "Chưa thu hồi tài khoản nào." },
] as const;

/** Quản lý NetSuite Supporter: người dùng và lịch sử thao tác. Quyền xem do database kiểm tra (ns_admin_list, ns_admin_history). */
export function NsAdmin() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"users" | "history">("users");
  const [who, setWho] = useState("");
  const fetchPage = useCallback(
    (action: string, before: number | null) => nsRpc<NsEvent[]>("ns_admin_history", { p_user: who || null, p_action: action || null, p_before: before, p_limit: PAGE }),
    [who]
  );

  const load = useCallback(() => nsRpc<Row[]>("ns_admin_list").then(setRows, (e: Error) => setError(e.message)), []);
  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  const save = async (r: Row, status: "approved" | "revoked", limit: number | null) => {
    if (status === "revoked" && !window.confirm(`Thu hồi quyền của ${r.email}? Mọi thiết bị của người này sẽ bị tắt ngay.`)) return;
    setBusy(true);
    setError("");
    try {
      await nsRpc("ns_admin_set", { p_user: r.user_id, p_status: status, p_device_limit: limit });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <PageHeader
        size="md"
        crumbs={[{ label: "Công cụ", href: "/cong-cu" }, { label: "NetSuite Supporter", href: NS_PATH }, { label: "Quản lý" }]}
        accent={NS_COLOR}
        eyebrow="Quản trị viên"
        title="Quản lý NetSuite"
        lead="Duyệt người dùng và xem mọi người, kể cả bạn, đã làm gì với công cụ. Chỉ tài khoản trong mục Được phép mới tải được file cài và dùng được công cụ. Thu hồi có hiệu lực ở thao tác tiếp theo của người đó, chậm nhất khoảng 1 phút."
      />
      {error && (
        <p role="alert" className="border border-brand-muted bg-brand-soft px-4 py-3 text-[14.5px] text-brand-soft-ink">
          {error}
        </p>
      )}
      {!rows && !error && <div className="skeleton h-40" role="status" aria-label="Đang tải" />}
      {rows && (
        <div className="flex gap-2" role="group" aria-label="Màn hình">
          {(
            [
              ["users", "Người dùng"],
              ["history", "Lịch sử thao tác"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={tab === id} className={tab === id ? cn(nsBtn, btn.sm) : cn(btn.ghost, btn.sm)} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
      )}
      {rows && tab === "history" && (
        <HistoryList
          fetchPage={fetchPage}
          empty="Chưa có thao tác nào."
          before={
            <select aria-label="Lọc theo người dùng" value={who} onChange={(e) => setWho(e.target.value)} className={selectClass}>
              <option value="">Tất cả người dùng</option>
              {rows.map((r) => (
                <option key={r.user_id} value={r.user_id}>
                  {r.email}
                  {r.user_id === user?.id ? " (bạn)" : ""}
                </option>
              ))}
            </select>
          }
        />
      )}
      {rows &&
        tab === "users" &&
        GROUPS.map((g) => {
          const list = rows.filter((r) => r.status === g.status);
          return (
            <Section key={g.status} title={g.title} action={<span className="text-ink-3 tabular-nums">{list.length}</span>}>
              {list.length === 0 ? <p className="text-ink-2">{g.empty}</p> : list.map((r) => <Account key={`${r.user_id}-${r.decided_at}`} row={r} busy={busy} onSave={save} onHistory={() => (setWho(r.user_id), setTab("history"))} />)}
            </Section>
          );
        })}
    </Page>
  );
}

function Account({ row: r, busy, onSave, onHistory }: { row: Row; busy: boolean; onHistory: () => void; onSave: (r: Row, status: "approved" | "revoked", limit: number | null) => void }) {
  const [limit, setLimit] = useState(r.device_limit === null ? "" : String(r.device_limit));
  const value = limit.trim() === "" ? null : Number(limit);
  const valid = value === null || (Number.isInteger(value) && value >= 1 && value <= 100);
  const approved = r.status === "approved";
  return (
    <Panel className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 px-4 py-4">
      <div className="min-w-0">
        <p className="font-semibold break-all">
          {r.name && r.name !== r.email ? `${r.name} · ` : ""}
          {r.email}
        </p>
        <p className="text-[13.5px] text-ink-3">
          Gửi lúc {when(r.requested_at)}
          {approved && ` · ${r.devices} thiết bị · dùng lần cuối ${when(r.last_seen_at)}`}
        </p>
        {r.status !== "pending" && (
          <p className="text-[13.5px] text-ink-3">
            {r.actions_30d.toLocaleString("vi-VN")} thao tác trong 30 ngày · gần nhất {when(r.last_action_at)}
            {!r.log_on && " · đang tắt lưu lịch sử"}
          </p>
        )}
        {r.note && <p className="mt-1.5 max-w-[70ch] text-[14.5px] text-ink-2">“{r.note}”</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-[14px] text-ink-2">
          Số thiết bị
          <input
            type="number"
            min={1}
            max={100}
            value={limit}
            placeholder="∞"
            title="Để trống: không giới hạn"
            onChange={(e) => setLimit(e.target.value)}
            className="h-9 w-20 rounded-lg border border-line-strong bg-surface px-2.5 text-ink tabular-nums"
          />
        </label>
        {r.status !== "pending" && (
          <button type="button" className={cn(btn.ghost, btn.sm)} onClick={onHistory}>
            Xem lịch sử
          </button>
        )}
        {approved ? (
          <>
            <button type="button" className={cn(btn.ghost, btn.sm, "disabled:opacity-50")} disabled={busy || !valid || value === r.device_limit} onClick={() => onSave(r, "approved", value)}>
              Lưu giới hạn
            </button>
            <button type="button" className={cn(btn.ghost, btn.sm, "!text-brand")} disabled={busy} onClick={() => onSave(r, "revoked", r.device_limit)}>
              Thu hồi
            </button>
          </>
        ) : (
          <>
            <button type="button" className={cn(nsBtn, btn.sm)} disabled={busy || !valid} onClick={() => onSave(r, "approved", value)}>
              {r.status === "revoked" ? "Cho phép lại" : "Duyệt"}
            </button>
            {r.status === "pending" && (
              <button type="button" className={cn(btn.ghost, btn.sm)} disabled={busy} onClick={() => onSave(r, "revoked", r.device_limit)}>
                Từ chối
              </button>
            )}
          </>
        )}
      </div>
    </Panel>
  );
}
