"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, ChevronUp, Clock, Minus, Plus } from "lucide-react";
import type { MsNote, MsPara, MsTab } from "@/data/interview/erp-mensetsu";
import { Jp } from "@/components/jlpt-n1/Jp";
import { cn } from "@/lib/utils";
import "./erp-reader.css";

const SIZES = [18, 20, 22, 25, 28, 32];
const LEAD_CLASS: Record<string, string> = { "Là gì": "l-what", "Vì sao": "l-why", "Làm thế nào": "l-how" };
const PREF_KEY = "erp-mensetsu";

interface Prefs {
  tab: string;
  furigana: boolean;
  vi: boolean;
  size: number;
  split: boolean;
}
const DEFAULT: Prefs = { tab: "", furigana: true, vi: false, size: 2, split: true };

const plain = (m: string) => m.replace(/\{([^|}]+)\|[^}]+\}/g, "$1");
/** Tách câu sau dấu 。 (dấu 。 không bao giờ nằm trong {漢字|かな}) */
const sentences = (m: string) => m.split(/(?<=。)/).filter((s) => s.trim());

function speakTime(tab: MsTab) {
  const chars = tab.blocks
    .flatMap((b) => b.paras.flatMap((p) => [p.ja, ...(p.list ?? [])]))
    .map(plain)
    .join("")
    .replace(/\s/g, "").length;
  const min = chars / 300;
  return min < 1 ? `${Math.max(10, Math.round((min * 60) / 10) * 10)}秒` : `約${Math.round(min * 2) / 2}分`;
}

/** Trang đọc kịch bản phỏng vấn: chữ Nhật đậm cỡ lớn, furigana, bản dịch, đánh dấu đoạn đang đọc. */
export function ErpReader({ tabs }: { tabs: MsTab[] }) {
  const [p, setP] = useState<Prefs>(DEFAULT);
  const [line, setLine] = useState(0);
  const loaded = useRef(false);
  const set = useCallback((patch: Partial<Prefs>) => setP((o) => ({ ...o, ...patch })), []);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREF_KEY) ?? "null") as Partial<Prefs> | null;
      // Khôi phục sau lần render đầu để HTML server và client khớp nhau
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved) setP((o) => ({ ...o, ...saved }));
      // Màn hình hẹp: cỡ chữ mặc định nhỏ hơn một bậc
      else if (window.innerWidth < 640) setP((o) => ({ ...o, size: 1 }));
    } catch {}
    loaded.current = true;
  }, []);
  useEffect(() => {
    if (!loaded.current) return;
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(p));
    } catch {}
  }, [p]);

  const ti = Math.max(0, tabs.findIndex((t) => t.id === p.tab));
  const tab = tabs[ti];
  const total = tab.blocks.reduce((n, b) => n + b.paras.length, 0);

  // Giữ tab đang chọn luôn nhìn thấy trên thanh tab cuộn ngang (điện thoại)
  useEffect(() => {
    document.querySelector(".ms-tab.on")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [ti]);

  const goTab = useCallback(
    (i: number) => {
      const t = tabs[(i + tabs.length) % tabs.length];
      set({ tab: t.id });
      setLine(0);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [tabs, set]
  );

  const goLine = useCallback(
    (i: number) => {
      const n = Math.min(total - 1, Math.max(0, i));
      setLine(n);
      document.querySelector(`[data-line="${n}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    },
    [total]
  );

  // Phím tắt: ↑↓ / j k / Space đổi đoạn, ← → đổi tab, F furigana, V tiếng Việt
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable]")) return;
      const k = e.key;
      if (k === "ArrowDown" || k === "j" || (k === " " && !e.shiftKey)) goLine(line + 1);
      else if (k === "ArrowUp" || k === "k" || (k === " " && e.shiftKey)) goLine(line - 1);
      else if (k === "ArrowRight") goTab(ti + 1);
      else if (k === "ArrowLeft") goTab(ti - 1);
      else if (k === "f") set({ furigana: !p.furigana });
      else if (k === "v") set({ vi: !p.vi });
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [line, ti, p.furigana, p.vi, goLine, goTab, set]);

  const fs = SIZES[p.size];
  let idx = 0;

  return (
    <div className={cn("ms", !p.furigana && "ms-nofuri")} style={{ ["--ms-fs" as string]: `${fs}px` }}>
      {/* Thanh công cụ dính */}
      <div className="ms-bar">
        <nav className="ms-tabs" aria-label="Phần phỏng vấn">
          {tabs.map((t, i) => (
            <button
              key={t.id}
              type="button"
              onClick={() => goTab(i)}
              aria-current={i === ti ? "page" : undefined}
              className={cn("ms-tab", i === ti && "on")}
            >
              <span className="ms-tab-n">{i + 1}</span>
              <span className="flex flex-col items-start">
                <span className="ms-tab-ja">{plain(t.ja)}</span>
                <span className="ms-tab-vi">{t.vi}</span>
              </span>
            </button>
          ))}
        </nav>
        <div className="ms-tools">
          <button type="button" className={cn("ms-tg", p.furigana && "on")} aria-pressed={p.furigana} onClick={() => set({ furigana: !p.furigana })} title="Phím F">
            ふりがな
          </button>
          <button type="button" className={cn("ms-tg", p.vi && "on")} aria-pressed={p.vi} onClick={() => set({ vi: !p.vi })} title="Phím V">
            Tiếng Việt
          </button>
          <button type="button" className={cn("ms-tg", p.split && "on")} aria-pressed={p.split} onClick={() => set({ split: !p.split })} title="Mỗi câu một dòng">
            1文ずつ
          </button>
          <div className="ms-size" role="group" aria-label="Cỡ chữ">
            <button type="button" onClick={() => set({ size: Math.max(0, p.size - 1) })} disabled={p.size === 0} aria-label="Chữ nhỏ hơn">
              <Minus aria-hidden />
            </button>
            <span>{fs}</span>
            <button type="button" onClick={() => set({ size: Math.min(SIZES.length - 1, p.size + 1) })} disabled={p.size === SIZES.length - 1} aria-label="Chữ lớn hơn">
              <Plus aria-hidden />
            </button>
          </div>
        </div>
      </div>

      {/* Tiêu đề phần */}
      <header className="ms-head">
        <h2>
          <Jp t={tab.ja} vi={false} />
        </h2>
        <span className="ms-head-vi">{tab.vi}</span>
        <span className="ms-time" title="Thời gian nói ước tính">
          <Clock aria-hidden /> {speakTime(tab)}
        </span>
      </header>

      <div className="ms-blocks">
        {tab.blocks.map((b) => (
          <section key={b.id} id={b.id} className="ms-card" aria-label={plain(b.title ?? b.tag ?? b.ask ?? tab.ja)}>
            {(b.tag || b.title || b.ask) && (
              <div className="ms-card-head">
                {b.ask && (
                  <p className="ms-ask">
                    <span>Q</span>
                    <Jp t={b.ask} vi />
                  </p>
                )}
                {(b.tag || b.title) && (
                  <div className="ms-title">
                    {b.tag && <span className="ms-tag">{b.tag}</span>}
                    {b.title && (
                      <h3>
                        <Jp t={b.title} vi={false} />
                      </h3>
                    )}
                  </div>
                )}
              </div>
            )}
            <div className="ms-lines">
              {b.paras.map((para) => {
                const i = idx++;
                return (
                  <Line key={i} i={i} para={para} active={i === line} split={p.split} vi={p.vi} onPick={() => setLine(i)} />
                );
              })}
            </div>
          </section>
        ))}

        {tab.glossary && (
          <section className="ms-card ms-gloss" aria-label="用語">
            <div className="ms-card-head">
              <div className="ms-title">
                <span className="ms-tag">用語</span>
                <h3>Từ chuyên môn</h3>
              </div>
            </div>
            <dl>
              {tab.glossary.map((g) => (
                <div key={g.ja}>
                  <dt>
                    <ruby>
                      {plain(g.ja)}
                      <rt>{g.kana}</rt>
                    </ruby>
                  </dt>
                  <dd>
                    <span className="ms-kana">{g.kana}</span>
                    {g.vi && <span>{g.vi}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {ti < tabs.length - 1 && (
          <button type="button" className="ms-next" onClick={() => goTab(ti + 1)}>
            <span className="text-[13px] font-semibold text-ink-3">Phần tiếp theo</span>
            <span className="ms-next-t">
              {plain(tabs[ti + 1].ja)} <span className="text-ink-3">· {tabs[ti + 1].vi}</span>
              <ArrowRight aria-hidden />
            </span>
          </button>
        )}
      </div>

      {/* Nút lên / xuống đoạn (tiện khi dùng điện thoại hoặc chuột) */}
      <div className="ms-pad" role="group" aria-label="Đoạn đang đọc">
        <button type="button" onClick={() => goLine(line - 1)} disabled={line === 0} aria-label="Đoạn trước">
          <ChevronUp aria-hidden />
        </button>
        <span>
          {line + 1}/{total}
        </span>
        <button type="button" onClick={() => goLine(line + 1)} disabled={line >= total - 1} aria-label="Đoạn sau">
          <ChevronDown aria-hidden />
        </button>
      </div>
      <p className="ms-keys">Phím tắt: ↑ ↓ đổi đoạn · ← → đổi phần · F furigana · V tiếng Việt</p>
    </div>
  );
}

function Line({
  i,
  para,
  active,
  split,
  vi,
  onPick,
}: {
  i: number;
  para: MsPara;
  active: boolean;
  split: boolean;
  vi: boolean;
  onPick: () => void;
}) {
  const parts = split ? sentences(para.ja) : [para.ja];
  return (
    <div data-line={i} className={cn("ms-line", active && "on")} onClick={onPick}>
      {para.lead && (
        <span className={cn("ms-lead", LEAD_CLASS[para.lead[1]])}>
          <Jp t={para.lead[0]} vi={false} />
          {vi && <small>{para.lead[1]}</small>}
        </span>
      )}
      <p className="ms-ja" lang="ja">
        {parts.map((s, k) => (
          <span key={k} className={split ? "ms-sent" : undefined}>
            <Jp t={s} vi={false} />
          </span>
        ))}
      </p>
      {para.list && (
        <ul className="ms-list" lang="ja">
          {para.list.map((li) => (
            <li key={li}>
              <Jp t={li} vi={false} />
            </li>
          ))}
        </ul>
      )}
      {vi && para.vi && (
        <p className="ms-vi">
          <Jp t={para.vi} vi />
        </p>
      )}
      {para.notes && <Notes notes={para.notes} />}
    </div>
  );
}

function Notes({ notes }: { notes: MsNote[] }) {
  return (
    <ul className="ms-notes" aria-label="Từ khó">
      {notes.map((n) => (
        <li key={n.ja}>
          <b lang="ja">{plain(n.ja)}</b>
          <span lang="ja">{n.kana}</span>
          {n.vi && <em>{n.vi}</em>}
        </li>
      ))}
    </ul>
  );
}
