"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { btn, Page, PageHeader, Panel, Section } from "@/components/ui/page";
import { cn } from "@/lib/utils";
import { NS_COLOR, NS_PATH } from "@/lib/ns/meta";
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
}
const GROUPS = [
  { status: "pending", title: "Chờ duyệt", empty: "Không có yêu cầu nào đang chờ." },
  { status: "approved", title: "Được phép", empty: "Chưa có tài khoản nào." },
  { status: "revoked", title: "Đã thu hồi", empty: "Chưa thu hồi tài khoản nào." },
] as const;

/** Duyệt / thu hồi quyền dùng NetSuite Supporter. Quyền xem trang do database kiểm tra (ns_admin_list). */
export function NsAdmin() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
        crumbs={[{ label: "Công cụ", href: "/cong-cu" }, { label: "NetSuite Supporter", href: NS_PATH }, { label: "Duyệt tài khoản" }]}
        accent={NS_COLOR}
        eyebrow="Quản trị viên"
        title="Duyệt tài khoản"
        lead="Chỉ tài khoản trong mục Được phép mới tải được file cài và dùng được công cụ. Thu hồi có hiệu lực ở thao tác tiếp theo của người đó, chậm nhất khoảng 1 phút."
      />
      {error && (
        <p role="alert" className="border border-brand-muted bg-brand-soft px-4 py-3 text-[14.5px] text-brand-soft-ink">
          {error}
        </p>
      )}
      {!rows && !error && <div className="skeleton h-40" role="status" aria-label="Đang tải" />}
      {rows &&
        GROUPS.map((g) => {
          const list = rows.filter((r) => r.status === g.status);
          return (
            <Section key={g.status} title={g.title} action={<span className="text-ink-3 tabular-nums">{list.length}</span>}>
              {list.length === 0 ? <p className="text-ink-2">{g.empty}</p> : list.map((r) => <Account key={`${r.user_id}-${r.decided_at}`} row={r} busy={busy} onSave={save} />)}
            </Section>
          );
        })}
    </Page>
  );
}

function Account({ row: r, busy, onSave }: { row: Row; busy: boolean; onSave: (r: Row, status: "approved" | "revoked", limit: number | null) => void }) {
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
