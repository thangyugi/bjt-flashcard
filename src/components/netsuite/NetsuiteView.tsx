"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ChevronRight, ClipboardCheck, Eye, EyeOff, FileText, Flag, Presentation } from "lucide-react";
import type { Block, Deck, Slide, T, Tone } from "@/data/netsuite/types";
import type { NsLabels } from "@/data/netsuite/labels";
import { PracticeView } from "./PracticeView";
import { useNetsuiteStore, type NsLang } from "@/store/netsuite-store";
import { LangCtx, Tx, pick } from "./text";
import { cn } from "@/lib/utils";

export interface DeckTab {
  slug: string;
  tab: T;
  slides: number;
  hasPractice: boolean;
}

const toneStyle = (tone: Tone | undefined, fallback: Tone = "teal") =>
  ({ "--tone": `var(--ns-${tone ?? fallback})` }) as CSSProperties;
const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * Trang đọc tài liệu NetSuite: thanh tab (mỗi file pptx là một tab), chuyển ngôn ngữ Nhật / Việt,
 * bật/tắt furigana; nội dung từng slide dựng lại bằng HTML theo bố cục file gốc.
 */
export function NetsuiteView({
  deck,
  tabs,
  labels,
  mode = "slides",
}: {
  deck: Deck;
  tabs: DeckTab[];
  labels: NsLabels;
  mode?: "slides" | "practice";
}) {
  const practice = mode === "practice" && deck.practice ? deck.practice : null;
  const lang = useNetsuiteStore((s) => s.lang);
  const setLang = useNetsuiteStore((s) => s.setLang);
  const furigana = useNetsuiteStore((s) => s.furigana);
  const toggleFurigana = useNetsuiteStore((s) => s.toggleFurigana);
  const visit = useNetsuiteStore((s) => s.visit);
  const [active, setActive] = useState("cover");

  useEffect(() => visit(deck.slug), [deck.slug, visit]);

  // Mục lục: tô slide đang đọc
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-ns-slide]"));
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: "-25% 0px -65% 0px" }
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [deck.slug, mode]);

  return (
    <LangCtx.Provider value={lang}>
      <div className="ns" data-lang={lang} data-furi={furigana ? "1" : "0"}>
        {/* Thanh công cụ dính: tab tài liệu + ngôn ngữ + furigana */}
        <div className="ns-bar">
          <nav aria-label="Tài liệu NetSuite" className="ns-tabs">
            {tabs.map((t) => {
              const on = t.slug === deck.slug;
              return (
                <Link key={t.slug} href={`/netsuite/${t.slug}${practice && t.hasPractice ? "/practice" : ""}`} aria-current={on ? "page" : undefined} className={cn("ns-tab", on && "on")}>
                  <span lang={lang === "ja" ? "ja" : undefined}>{pick(t.tab, lang)}</span>
                  <span className="cnt">{t.slides}</span>
                </Link>
              );
            })}
          </nav>
          <div className="ns-tools">
            <div className="ns-seg" role="group" aria-label="Ngôn ngữ nội dung">
              <button type="button" aria-pressed={lang === "ja"} onClick={() => setLang("ja")} className="font-jp">
                日本語
              </button>
              <button type="button" aria-pressed={lang === "vi"} onClick={() => setLang("vi")}>
                Tiếng Việt
              </button>
            </div>
            <button
              type="button"
              onClick={toggleFurigana}
              aria-pressed={furigana}
              disabled={lang === "vi"}
              className={cn("ns-furi font-jp", furigana && lang === "ja" && "on")}
              title="Bật / tắt cách đọc trên kanji"
            >
              ふりがな
            </button>
          </div>
          {deck.practice && (
            <nav className="ns-modes" aria-label="Chế độ xem">
              <Link href={`/netsuite/${deck.slug}`} aria-current={!practice ? "page" : undefined}>
                <Presentation className="h-4 w-4" aria-hidden />
                <Tx t={labels.slides} />
              </Link>
              <Link href={`/netsuite/${deck.slug}/practice`} aria-current={practice ? "page" : undefined}>
                <ClipboardCheck className="h-4 w-4" aria-hidden />
                <Tx t={labels.practice} />
                <span className="cnt">{deck.practice.exercises.length}</span>
              </Link>
            </nav>
          )}
        </div>

        <div className="ns-grid">
          {practice ? (
            <aside className="ns-toc" aria-label="Danh sách bài thực hành">
              <p className="ns-toc-h">
                <ClipboardCheck className="h-3.5 w-3.5" aria-hidden />
                {pick(labels.practiceTitle, lang)}
              </p>
              <ol>
                <li>
                  <a href="#prep" className={cn(active === "prep" && "on")}>
                    <span className="n">00</span>
                    <span>{pick(labels.prep, lang)}</span>
                  </a>
                </li>
                {practice.exercises.map((ex, i) => {
                  const id = `ex${i + 1}`;
                  return (
                    <li key={id}>
                      <a href={`#${id}`} className={cn(active === id && "on")}>
                        <span className="n">{pad2(i + 1)}</span>
                        <span>{pick(ex.title, lang).replace(/^[^｜]*｜/, "")}</span>
                      </a>
                    </li>
                  );
                })}
              </ol>
            </aside>
          ) : (
          <aside className="ns-toc" aria-label="Danh sách slide">
              <p className="ns-toc-h">
                <FileText className="h-3.5 w-3.5" aria-hidden />
                {deck.slides.length + 1} slide
              </p>
              <ol>
                <li>
                  <a href="#cover" className={cn(active === "cover" && "on")}>
                    <span className="n">01</span>
                    <span>{pick(deck.cover.title, lang).replace(/\n/g, " ")}</span>
                  </a>
                </li>
                {deck.slides.map((s, i) => {
                  const id = `s${i + 2}`;
                  return (
                    <li key={id}>
                      <a href={`#${id}`} className={cn(active === id && "on")}>
                        <span className="n">{pad2(i + 2)}</span>
                        <span>{pick(s.title, lang)}</span>
                      </a>
                    </li>
                  );
                })}
              </ol>
            </aside>
          )}

          <div className="ns-main">
            {practice ? (
              <PracticeView slug={deck.slug} practice={practice} labels={labels} />
            ) : (
              <>
                <CoverSlide deck={deck} />
                {deck.slides.map((s, i) => (
                  <SlideView key={i} slide={s} num={i + 2} step={deck.step} />
                ))}
                {deck.practice && (
                  <Link href={`/netsuite/${deck.slug}/practice`} className="ns-cta">
                    <ClipboardCheck className="h-6 w-6 shrink-0" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17px] font-extrabold">
                        <Tx t={labels.start} />
                      </span>
                      <span className="block text-[13px] opacity-80">
                        {deck.practice.exercises.length} · {pick(labels.practiceTitle, lang)}
                      </span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0" aria-hidden />
                  </Link>
                )}
              </>
            )}
            <DeckPager deck={deck} tabs={tabs} lang={lang} practice={!!practice} />
          </div>
        </div>
      </div>
    </LangCtx.Provider>
  );
}

function CoverSlide({ deck }: { deck: Deck }) {
  const c = deck.cover;
  return (
    <section id="cover" data-ns-slide className="ns-cover" aria-label="Trang bìa">
      <div className="ns-cover-text">
        {c.kicker && (
          <p className="kicker">
            <Tx t={c.kicker} />
          </p>
        )}
        <h2 className="title">
          <Tx t={c.title} />
        </h2>
        <p className="sub">
          <Tx t={c.sub} />
        </p>
        {c.badge && (
          <p className="badge">
            <Tx t={c.badge} />
          </p>
        )}
        {c.lines && (
          <div className="lines">
            {c.lines.map((l, i) => (
              <p key={i} className={i === 0 ? "l1" : "l2"}>
                <Tx t={l} />
              </p>
            ))}
          </div>
        )}
        {c.foot && (
          <p className="foot">
            <Tx t={c.foot} />
          </p>
        )}
        {c.credit && <p className="credit">{c.credit[0]}</p>}
      </div>
      <div className="ns-cover-art">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={deck.image} alt="" width={1200} height={800} />
      </div>
      <p className="ns-file">
        <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="truncate">{deck.file}</span>
      </p>
    </section>
  );
}

function SlideView({ slide, num, step }: { slide: Slide; num: number; step?: string }) {
  const main = slide.blocks.filter((b) => b.kind !== "note");
  const notes = slide.blocks.filter((b) => b.kind === "note");
  return (
    <section id={`s${num}`} data-ns-slide className="ns-slide" aria-labelledby={`s${num}-t`}>
      <header className="ns-head">
        <div className="min-w-0">
          <p className="ns-num">{pad2(num)}</p>
          <h2 id={`s${num}-t`} className="ns-title">
            <Tx t={slide.title} />
          </h2>
          {slide.sub && (
            <p className="ns-sub">
              <Tx t={slide.sub} />
            </p>
          )}
        </div>
        {step && <span className="ns-step">{step}</span>}
      </header>
      <div className={cn("ns-body", slide.layout === "split" && "split")}>
        {main.map((b, i) => (
          <BlockView key={i} block={b} />
        ))}
      </div>
      {notes.map((b, i) => (
        <BlockView key={`n${i}`} block={b} />
      ))}
    </section>
  );
}

function BlockView({ block: b }: { block: Block }) {
  switch (b.kind) {
    case "cards":
      return (
        <div className={cn("ns-cards", b.cols === 3 ? "c3" : "c2", b.inline && "inline")}>
          {b.items.map((it, i) => (
            <article key={i} className="ns-card" style={toneStyle(it.tone)}>
              <h3>
                <Tx t={it.h} />
              </h3>
              <div className="bd">
                {it.body.map((p, j) => (
                  <p key={j}>
                    <Tx t={p} />
                  </p>
                ))}
              </div>
            </article>
          ))}
        </div>
      );
    case "flow":
      return (
        <ol className="ns-flow">
          {b.items.map((it, i) => (
            <li key={i} style={toneStyle(it.tone)}>
              {i > 0 && <ChevronRight className="arrow" aria-hidden />}
              <div className="node">
                <span className="dot">{it.n}</span>
                <h3>
                  <Tx t={it.h} />
                </h3>
                {it.body && (
                  <p>
                    <Tx t={it.body} />
                  </p>
                )}
              </div>
            </li>
          ))}
          {b.end && (
            <li className="end" style={toneStyle("teal")}>
              <ChevronRight className="arrow" aria-hidden />
              <div className="node">
                <span className="dot">{b.end}</span>
                <Flag className="h-5 w-5 text-[var(--ns-teal)]" aria-hidden />
              </div>
            </li>
          )}
        </ol>
      );
    case "list":
      return (
        <div className={cn("ns-panel", b.soft && "soft")}>
          <h3 className="ns-label">
            <Tx t={b.label} />
          </h3>
          <ul className="ns-bullets">
            {b.items.map((t, i) => (
              <li key={i}>
                <Tx t={t} />
              </li>
            ))}
          </ul>
        </div>
      );
    case "timeline":
      return (
        <div className="ns-panel">
          <h3 className="ns-label ink">
            <Tx t={b.label} />
          </h3>
          <ol className="ns-time">
            {b.items.map((it, i) => (
              <li key={i}>
                <span className="chip">
                  <Tx t={it.t} />
                </span>
                <Tx t={it.label} />
              </li>
            ))}
          </ol>
        </div>
      );
    case "terms":
      return (
        <div className="ns-terms">
          <h3 className="pill">
            <Tx t={b.label} />
          </h3>
          <dl>
            {b.items.map((it, i) => (
              <div key={i}>
                <dt>
                  <Tx t={it.h} />
                </dt>
                <dd>
                  <Tx t={it.body} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      );
    case "goal":
      return (
        <div className="ns-goal">
          <h3 className="ns-label">
            <Tx t={b.label} />
          </h3>
          <p className="big">
            <Tx t={b.body} />
          </p>
          {b.sub && (
            <p className="small">
              <Tx t={b.sub} />
            </p>
          )}
        </div>
      );
    case "steps":
      return (
        <div className="ns-panel">
          <h3 className="ns-label ink">
            <Tx t={b.label} />
          </h3>
          <ol className="ns-steps">
            {b.items.map((t, i) => (
              <li key={i}>
                <span className="sq">{i + 1}</span>
                <Tx t={t} />
              </li>
            ))}
          </ol>
        </div>
      );
    case "quiz":
      return (
        <div className="ns-quiz">
          {b.items.map((it, i) => (
            <QuizRow key={i} n={i + 1} q={it.q} label={it.label} a={it.a} />
          ))}
        </div>
      );
    case "points":
      return (
        <ol className="ns-points">
          {b.items.map((t, i) => (
            <li key={i}>
              <span className="sq">{i + 1}</span>
              <Tx t={t} />
            </li>
          ))}
        </ol>
      );
    case "note":
      return (
        <p className={cn("ns-note", b.dark && "dark")}>
          <Tx t={b.body} />
        </p>
      );
  }
}

/** Câu hỏi kiểm tra: tự trả lời trước, bấm để xem đáp án của giảng viên */
function QuizRow({ n, q, label, a }: { n: number; q: T; label: T; a: T }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="row">
      <div className="q">
        <span className="qn">Q{n}</span>
        <Tx t={q} />
      </div>
      <div className={cn("a", open && "open")}>
        <div className="flex items-center justify-between gap-2">
          <span className="al">
            <Tx t={label} />
          </span>
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="ns-reveal">
            {open ? <EyeOff className="h-3.5 w-3.5" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />}
            {open ? "Ẩn" : "Xem đáp án"}
          </button>
        </div>
        <p className="at" aria-hidden={!open}>
          <Tx t={a} />
        </p>
      </div>
    </div>
  );
}

/** Chuyển sang tài liệu trước / sau ở cuối trang */
function DeckPager({ deck, tabs, lang, practice }: { deck: Deck; tabs: DeckTab[]; lang: NsLang; practice: boolean }) {
  const href = (t: DeckTab) => `/netsuite/${t.slug}${practice && t.hasPractice ? "/practice" : ""}`;
  const i = tabs.findIndex((t) => t.slug === deck.slug);
  const prev = tabs[i - 1];
  const next = tabs[i + 1];
  if (!prev && !next) return null;
  return (
    <nav className="ns-pager" aria-label="Tài liệu trước / sau">
      {prev ? (
        <Link href={href(prev)} className="p">
          <span className="k">← Tài liệu trước</span>
          <span className="v">{pick(prev.tab, lang)}</span>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link href={href(next)} className="p nx">
          <span className="k">Tài liệu tiếp theo →</span>
          <span className="v">{pick(next.tab, lang)}</span>
        </Link>
      )}
    </nav>
  );
}
