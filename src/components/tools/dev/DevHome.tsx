"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { btn, Page, PageHeader, Panel, Section } from "@/components/ui/page";
import { cn } from "@/lib/utils";
import { NS_COLOR, NS_DEV_PATH, NS_PATH } from "@/lib/ns/meta";
import type { Config } from "@/lib/ns/dev/types";
import { nsBtn, nsRpc, when } from "../shared";
import { dev, type Blueprint, type Suggestion } from "./api";
import { Workspace } from "./Workspace";

interface Item {
  id: string;
  title: string;
  updated_at: string;
  files: number;
}

export function DevHome() {
  const id = useSearchParams().get("id");
  return id ? <Workspace key={id} id={id} /> : <ProjectList />;
}

function ProjectList() {
  const { user } = useAuth();
  const [list, setList] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (user) nsRpc<Item[]>("ns_projects").then(setList, (e: Error) => setError(e.message));
  }, [user]);
  const remove = async (p: Item) => {
    if (!window.confirm(`Xóa dự án “${p.title}” cùng toàn bộ code trên LeoEdu? Không khôi phục lại được.`)) return;
    try {
      await nsRpc("ns_delete_project", { p_id: p.id });
      setList((l) => l && l.filter((x) => x.id !== p.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <Page>
      <PageHeader
        size="md"
        crumbs={[{ label: "Công cụ", href: "/cong-cu" }, { label: "NetSuite Supporter", href: NS_PATH }, { label: "Dự án" }]}
        accent={NS_COLOR}
        eyebrow="NetSuite Supporter"
        title="Dự án code"
        lead="Dán yêu cầu, nhận khung code chạy được, sửa và thử ngay tại đây, rồi làm theo từng bước để đưa lên NetSuite."
      />
      {error && (
        <p role="alert" className="border border-brand-muted bg-brand-soft px-4 py-3 text-[14.5px] text-brand-soft-ink">
          {error}
        </p>
      )}
      {list && list.length > 0 && (
        <Section title="Dự án của tôi" action={<span className="text-ink-3 tabular-nums">{list.length}</span>}>
          <ul className="flex flex-col gap-3">
            {list.map((p) => (
              <Panel as="li" key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                <div className="min-w-0">
                  <Link href={`${NS_DEV_PATH}?id=${p.id}`} className="font-semibold break-words hover:underline">
                    {p.title}
                  </Link>
                  <p className="text-[13.5px] text-ink-3">
                    {p.files} file · sửa lúc {when(p.updated_at)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link href={`${NS_DEV_PATH}?id=${p.id}`} className={cn(nsBtn, btn.sm)}>
                    Mở
                  </Link>
                  <button type="button" className={cn(btn.ghost, btn.sm, "!text-brand")} onClick={() => remove(p)}>
                    Xóa
                  </button>
                </div>
              </Panel>
            ))}
          </ul>
        </Section>
      )}
      {list && <NewProject onError={setError} />}
      {!list && !error && <div className="skeleton h-40" role="status" aria-label="Đang tải" />}
    </Page>
  );
}

const inputClass = "w-full rounded-[10px] border border-line-strong bg-surface px-3.5 py-2.5 text-[15px] font-normal";

function NewProject({ onError }: { onError: (m: string) => void }) {
  const router = useRouter();
  const [meta, setMeta] = useState<{ blueprints: Blueprint[]; defaults: Config } | null>(null);
  const [title, setTitle] = useState("");
  const [spec, setSpec] = useState("");
  const [config, setConfig] = useState<Config | null>(null);
  const [hint, setHint] = useState<Suggestion | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dev.meta().then((m) => {
      setMeta(m);
      setConfig(m.defaults);
    }, (e: Error) => onError(e.message));
  }, [onError]);

  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    onError("");
    try {
      await fn();
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setBusy(false);
    }
  };
  const suggest = () =>
    act(async () => {
      const s = await dev.suggest(spec);
      setHint(s);
      setConfig((c) => c && { ...c, blueprint: s.blueprint, field: s.field ?? c.field });
    });
  const create = (e: FormEvent) => {
    e.preventDefault();
    void act(async () => {
      const made = await dev.create(title, config!);
      const id = await nsRpc<string>("ns_create_project", { p_title: title.trim(), p_spec: spec, p_config: made.config, p_files: made.files });
      router.push(`${NS_DEV_PATH}?id=${id}`);
    });
  };
  if (!meta || !config) return <div className="skeleton h-40" role="status" aria-label="Đang tải" />;
  const field = (k: keyof Config, label: string, help: string) => (
    <label className="flex flex-col gap-1.5 text-[14px] font-semibold">
      {label}
      <input className={inputClass} value={config[k]} required onChange={(e) => setConfig({ ...config, [k]: e.target.value })} />
      <span className="text-[13px] font-normal text-ink-3">{help}</span>
    </label>
  );
  return (
    <Section title="Dự án mới">
      <form onSubmit={create} className="flex max-w-[900px] flex-col gap-7">
        <label className="flex flex-col gap-1.5 text-[14px] font-semibold">
          Tên màn hình hoặc chức năng
          <input className={inputClass} value={title} required maxLength={100} placeholder="顧客情報更新画面" onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5 text-[14px] font-semibold">
          Yêu cầu
          <textarea className={cn(inputClass, "min-h-[180px]")} value={spec} maxLength={60000} placeholder="Dán nguyên văn yêu cầu vào đây" onChange={(e) => setSpec(e.target.value)} />
          <span className="text-[13px] font-normal text-ink-3">Bỏ tên khách hàng và thông tin mật trước khi dán.</span>
        </label>
        <button type="button" className={cn(btn.ghost, btn.sm, "self-start")} disabled={busy || !spec.trim()} onClick={suggest}>
          Gợi ý loại script từ yêu cầu
        </button>
        {hint && (
          <div className="border border-line-strong px-4 py-3 text-[14.5px]" aria-live="polite">
            {hint.found.length ? (
              <>
                <p className="font-semibold">Yêu cầu này có vẻ cần:</p>
                <ul className="mt-1.5 flex flex-col gap-1">
                  {hint.found.map((f) => (
                    <li key={f.script}>
                      <b>{f.script}</b>: {f.why} <span className="text-ink-3">(thấy từ “{f.word}”)</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-ink-3">Gợi ý dựa trên từ khóa, hãy đọc lại yêu cầu trước khi chọn.</p>
              </>
            ) : (
              <p>Chưa nhận ra loại script nào. Hãy chọn mẫu gần nhất bên dưới.</p>
            )}
          </div>
        )}
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-[14px] font-semibold">Bắt đầu từ mẫu</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {meta.blueprints.map((b) => (
              <label key={b.id} className={cn("panel flex cursor-pointer gap-3 px-4 py-3.5", config.blueprint === b.id && "outline-2 outline-[#36677d]")}>
                <input type="radio" name="blueprint" className="mt-1 h-4 w-4 shrink-0 accent-[#36677d]" checked={config.blueprint === b.id} onChange={() => setConfig({ ...config, blueprint: b.id })} />
                <span>
                  <span className="block font-semibold">{b.name}</span>
                  <span className="block text-[13.5px] text-ink-2">{b.text}</span>
                  <span className="block text-[13px] text-ink-3">{b.scripts.join(" + ")}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-5 sm:grid-cols-2">
          {field("key", "Mã dự án", "Dùng trong mọi ID, ví dụ customscript_cust_upd_sl")}
          {field("record", "Loại record", "customer, vendor, salesorder, customrecord_…")}
          {field("field", "Field ID cần xử lý", "ID đầy đủ, ví dụ custentity_training_status")}
          {field("fieldLabel", "Tên field trên màn hình", "Đúng như trong yêu cầu")}
          {field("value", "Giá trị mặc định", "Giá trị sẽ ghi vào field")}
        </div>
        <button className={cn(nsBtn, "self-start")} disabled={busy}>
          {busy ? "Đang tạo…" : "Tạo dự án"}
        </button>
      </form>
    </Section>
  );
}
