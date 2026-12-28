"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { AsideNote, btn, Page, PageHeader, Panel, Section, WithAside } from "@/components/ui/page";
import { cn } from "@/lib/utils";
import { nsBridge, onNsHello, type NsExtension } from "@/lib/ns/bridge";
import { NS_ADMIN_PATH, NS_COLOR, NS_DEV_PATH, NS_HISTORY_PATH } from "@/lib/ns/meta";
import { nsBtn, nsRpc, when } from "./shared";

interface Access {
  status: "none" | "pending" | "approved" | "revoked";
  device_limit: number | null;
  is_admin: boolean;
  devices: { id: string; label: string; created_at: string; last_seen_at: string; active: boolean }[];
}

/** Tên dễ nhận của trình duyệt này, vd. "Chrome trên Windows" */
function deviceLabel() {
  const ua = navigator.userAgent;
  const os = /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "macOS" : /CrOS/.test(ua) ? "ChromeOS" : "Linux";
  return `${/Edg\//.test(ua) ? "Edge" : "Chrome"} trên ${os}`;
}
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function NsTool() {
  const { user, session } = useAuth();
  const [access, setAccess] = useState<Access | null>(null);
  // undefined: đang hỏi; null: chưa cài
  const [ext, setExt] = useState<NsExtension | null | undefined>(undefined);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadAccess = useCallback(() => nsRpc<Access>("ns_my_access").then(setAccess, (e) => setError(message(e))), []);
  const loadExt = useCallback(() => nsBridge("status").then(setExt, () => setExt(null)), []);

  useEffect(() => {
    if (!user) return;
    void loadAccess();
    void loadExt();
    // Quay lại tab này (sau khi cài extension, đổi cài đặt, hoặc được duyệt) thì cập nhật
    const again = () => {
      if (document.visibilityState !== "visible") return;
      void loadAccess();
      void loadExt();
    };
    document.addEventListener("visibilitychange", again);
    const off = onNsHello(loadExt);
    return () => {
      document.removeEventListener("visibilitychange", again);
      off();
    };
  }, [user, loadAccess, loadExt]);

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(message(e) === "reload" || message(e) === "missing" ? "Công cụ vừa được cập nhật. Hãy tải lại trang này." : message(e));
    } finally {
      setBusy(false);
      void loadAccess();
      void loadExt();
    }
  };

  const on = !!ext?.on && ext.userId === user?.id && !!access?.devices.some((d) => d.id === ext.deviceId && d.active);
  const toggle = () => {
    if (!ext || !user) return;
    // Mở khung bên phải phải nằm ngay trong cú bấm, trước mọi lần chờ
    if (!on && ext.scripts && ext.mode === "side") void nsBridge("openSide").catch(() => {});
    void act(async () => {
      if (on) return nsBridge("off");
      const token = await nsRpc<string>("ns_pair_device", { p_device: ext.deviceId, p_label: deviceLabel() });
      return nsBridge("on", { token, userId: user.id });
    });
  };
  const removeDevice = (id: string) =>
    act(async () => {
      if (id === ext?.deviceId && ext.on) await nsBridge("off");
      await nsRpc("ns_remove_device", { p_device: id });
    });
  const download = () =>
    act(async () => {
      const res = await fetch("/api/ns/extension", { method: "POST", headers: { Authorization: `Bearer ${session?.access_token}` } });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Không tải được file.");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download = "netsuite-supporter.zip";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });

  const approved = access?.status === "approved";
  return (
    <Page>
      <PageHeader
        crumbs={[{ label: "Công cụ", href: "/cong-cu" }, { label: "NetSuite Supporter" }]}
        accent={NS_COLOR}
        eyebrow="NetSuite Tools"
        title={["NetSuite", "Supporter"]}
        lead="Tra field ID, script, context và luồng nghiệp vụ ngay trên trang NetSuite đang mở. Công cụ chỉ đọc, không sửa dữ liệu NetSuite."
        aside={approved && <Switch on={on} ext={ext} busy={busy} onToggle={toggle} />}
        actions={
          access && (
            <>
              {approved && (
                <Link href={NS_DEV_PATH} className={nsBtn}>
                  Dự án code
                </Link>
              )}
              {access.status !== "none" && (
                <Link href={NS_HISTORY_PATH} className={btn.ghost}>
                  Lịch sử và code đã lưu
                </Link>
              )}
              {access.is_admin && (
                <Link href={NS_ADMIN_PATH} className={btn.ghost}>
                  Quản lý người dùng
                </Link>
              )}
            </>
          )
        }
      />
      {error && (
        <p role="alert" className="border border-brand-muted bg-brand-soft px-4 py-3 text-[14.5px] text-brand-soft-ink">
          {error}
        </p>
      )}
      {!access ? (
        !error && <div className="skeleton h-40" role="status" aria-label="Đang tải" />
      ) : !approved ? (
        <Request access={access} busy={busy} onSend={(note) => act(() => nsRpc("ns_request_access", { p_note: note }))} />
      ) : (
        <WithAside
          aside={
            <>
              <AsideNote title="Dữ liệu">
                <p>
                  Giá trị field, tên khách, số đơn và mã hàng ở lại trong trình duyệt. Máy chủ LeoEdu nhận field ID, nhãn, ID nội bộ, số lượng, trạng thái và đoạn
                  code bạn dán vào để xử lý. Tên thao tác, loại record và field ID được lưu vào lịch sử; bạn và quản trị viên xem được. Bạn tắt được trong trang Lịch sử.
                </p>
              </AsideNote>
              <AsideNote title="Trước khi dùng">
                <p>Thử trên Sandbox trước, và hỏi quy định của công ty hoặc khách hàng khi cài vào máy làm dự án.</p>
              </AsideNote>
            </>
          }
        >
          <div className="flex flex-col gap-10">
            <Install ext={ext} busy={busy} onDownload={download} onSettings={() => void nsBridge("settings").catch(() => {})} />
            <Devices access={access} current={ext?.deviceId} busy={busy} onRemove={removeDevice} />
          </div>
        </WithAside>
      )}
    </Page>
  );
}

function Switch({ on, ext, busy, onToggle }: { on: boolean; ext: NsExtension | null | undefined; busy: boolean; onToggle: () => void }) {
  const hint =
    ext === undefined
      ? "Đang kiểm tra trình duyệt…"
      : ext === null
        ? "Trình duyệt này chưa cài công cụ. Làm theo các bước cài đặt bên dưới."
        : !ext.scripts
          ? "Còn thiếu quyền “Allow User Scripts”, xem bước 3 bên dưới."
          : on
            ? "Chuyển sang tab NetSuite để dùng."
            : "Bật để dùng trên các tab NetSuite của trình duyệt này.";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <span id="ns-switch" className="hx-title text-[26px]">
          {on ? "Đang bật" : "Đang tắt"}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby="ns-switch"
          disabled={!ext || busy || (!on && !ext.scripts)}
          onClick={onToggle}
          className={cn(
            "relative h-9 w-16 shrink-0 rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-50",
            on ? "border-[#36677d] bg-[#36677d]" : "border-line-strong bg-track"
          )}
        >
          <span className={cn("absolute top-[3px] left-[3px] h-7 w-7 rounded-full bg-white transition-transform", on && "translate-x-7")} aria-hidden />
        </button>
      </div>
      <p className="text-[14px] leading-relaxed text-ink-2" aria-live="polite">
        {hint}
      </p>
    </div>
  );
}

function Request({ access, busy, onSend }: { access: Access; busy: boolean; onSend: (note: string) => void }) {
  if (access.status === "revoked")
    return (
      <Section title="Quyền dùng đã bị thu hồi">
        <p className="max-w-[60ch] text-ink-2">Tài khoản này không còn được phép dùng NetSuite Supporter. Hãy liên hệ quản trị viên nếu bạn vẫn cần dùng.</p>
      </Section>
    );
  if (access.status === "pending")
    return (
      <Section title="Đang chờ duyệt">
        <p className="max-w-[60ch] text-ink-2">Yêu cầu của bạn đã được gửi. Khi quản trị viên duyệt, trang này sẽ hiện công tắc và file cài.</p>
      </Section>
    );
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSend(String(new FormData(e.currentTarget).get("note") ?? ""));
  };
  return (
    <Section title="Xin quyền dùng">
      <form onSubmit={submit} className="flex max-w-[640px] flex-col gap-4">
        <p className="text-ink-2">{access.is_admin ? "Bạn là quản trị viên nên được duyệt ngay khi gửi." : "Công cụ chỉ mở cho tài khoản đã được quản trị viên duyệt."}</p>
        <label className="flex flex-col gap-2 text-[14px] font-semibold">
          Lời nhắn cho quản trị viên (không bắt buộc)
          <textarea name="note" rows={3} maxLength={500} className="rounded-[10px] border border-line-strong bg-surface px-3.5 py-2.5 text-[15px] font-normal" />
        </label>
        <button className={cn(nsBtn, "self-start")} disabled={busy}>
          Gửi yêu cầu
        </button>
      </form>
    </Section>
  );
}

function Install({ ext, busy, onDownload, onSettings }: { ext: NsExtension | null | undefined; busy: boolean; onDownload: () => void; onSettings: () => void }) {
  const steps: { title: string; done: boolean; body: ReactNode }[] = [
    {
      title: "Tải file cài",
      done: !!ext,
      body: (
        <>
          <p>Tải về rồi giải nén vào một thư mục cố định. Đừng xóa thư mục này sau khi cài.</p>
          <button type="button" className={cn(ext ? btn.ghost : nsBtn, btn.sm, "self-start")} disabled={busy} onClick={onDownload}>
            Tải netsuite-supporter.zip
          </button>
        </>
      ),
    },
    {
      title: "Nạp vào trình duyệt",
      done: !!ext,
      body: (
        <p>
          Mở <code className="rounded bg-surface-2 px-1.5 py-0.5 text-[13px]">chrome://extensions</code>, bật <b>Developer mode</b>, bấm <b>Load unpacked</b> và chọn
          thư mục <b>netsuite-supporter</b> vừa giải nén. Cần Chrome hoặc Edge bản 135 trở lên.
        </p>
      ),
    },
    {
      title: "Bật “Allow User Scripts”",
      done: !!ext?.scripts,
      body: (
        <>
          <p>Trong trang chi tiết của NetSuite Supporter, bật “Allow User Scripts”. Trình duyệt bản cũ hơn 138 không có mục này, chỉ cần Developer mode.</p>
          {ext && !ext.scripts && (
            <button type="button" className={cn(nsBtn, btn.sm, "self-start")} onClick={onSettings}>
              Mở trang chi tiết
            </button>
          )}
        </>
      ),
    },
  ];
  return (
    <Section title="Cài đặt" action={ext && <span className="text-ink-3">Phiên bản {ext.version}</span>}>
      <ol className="flex flex-col">
        {steps.map((s, i) => (
          <li key={s.title} className="grid grid-cols-[36px_minmax(0,1fr)] gap-3 border-b border-line py-4 first:pt-0">
            <span className={cn("grid h-8 w-8 place-items-center rounded-full border text-[14px] font-bold", s.done ? "border-ok bg-ok text-white" : "border-line-strong")}>
              {s.done ? "✓" : i + 1}
            </span>
            <div className="flex flex-col gap-2.5 text-[15px] leading-relaxed text-ink-2">
              <h3 className="pt-1 font-bold text-ink">
                {s.title}
                {s.done && <span className="sr-only"> (đã xong)</span>}
              </h3>
              {s.body}
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}

function Devices({ access, current, busy, onRemove }: { access: Access; current?: string; busy: boolean; onRemove: (id: string) => void }) {
  const limit = access.device_limit;
  return (
    <Section title="Thiết bị" action={<span className="text-ink-3 tabular-nums">{limit === null ? `${access.devices.length} thiết bị` : `${access.devices.length}/${limit} thiết bị`}</span>}>
      {access.devices.length === 0 ? (
        <p className="text-ink-2">Chưa có trình duyệt nào. Bật công tắc để thêm trình duyệt này.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {access.devices.map((d) => (
            <Panel as="li" key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-semibold">
                  {d.label || "Trình duyệt"} {d.id === current && <span className="text-[13px] font-medium text-ink-3">(trình duyệt này)</span>}
                </p>
                <p className="text-[13.5px] text-ink-3">
                  {d.active ? "Đang bật" : "Đang tắt"} · dùng lần cuối {when(d.last_seen_at)}
                </p>
              </div>
              <button type="button" className={cn(btn.ghost, btn.sm)} disabled={busy} onClick={() => onRemove(d.id)}>
                Gỡ
              </button>
            </Panel>
          ))}
        </ul>
      )}
    </Section>
  );
}
