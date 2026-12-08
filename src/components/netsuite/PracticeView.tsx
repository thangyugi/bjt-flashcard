"use client";

import { useContext, useState } from "react";
import Link from "next/link";
import { Check, Clock, Eye, EyeOff, Info, RotateCcw, Target } from "lucide-react";
import type { Exercise, Practice, T } from "@/data/netsuite/types";
import type { NsLabels } from "@/data/netsuite/labels";
import { useNetsuiteStore } from "@/store/netsuite-store";
import { Jp } from "@/components/jlpt-n1/Jp";
import { cn } from "@/lib/utils";
import { LangCtx, Tx, pick } from "./text";

const stepKey = (slug: string, ex: number, kind: "s" | "c", i: number) => `${slug}.${ex}.${kind}.${i}`;

/**
 * Hướng dẫn thực hành của một tài liệu: phần chuẩn bị, rồi từng bài (mục tiêu, các bước có đường dẫn menu,
 * bài tập ra quyết định, điểm kiểm tra). Bước và điểm kiểm tra bấm để đánh dấu đã làm (lưu trên máy).
 */
export function PracticeView({ slug, practice, labels }: { slug: string; practice: Practice; labels: NsLabels }) {
  const done = useNetsuiteStore((s) => s.done);
  const resetDone = useNetsuiteStore((s) => s.resetDone);
  const lang = useContext(LangCtx);

  const total = practice.exercises.reduce((n, ex) => n + ex.steps.length + ex.check.length, 0);
  const finished = Object.keys(done).filter((k) => k.startsWith(`${slug}.`)).length;
  const pct = total ? Math.round((finished / total) * 100) : 0;

  return (
    <>
      <section id="prep" data-ns-slide className="ns-slide ns-prac-intro" aria-labelledby="prep-t">
        <header className="ns-head">
          <div className="min-w-0">
            <p className="ns-num">{pick(labels.practice, lang).toUpperCase()}</p>
            <h2 id="prep-t" className="ns-title">
              <Tx t={labels.practiceTitle} />
            </h2>
            <p className="ns-sub">
              <Tx t={practice.intro} />
            </p>
          </div>
        </header>

        <div className="ns-progress">
          <div className="flex items-center justify-between gap-3 text-[13px] font-bold">
            <span>
              <Tx t={labels.progress} /> · {finished}/{total}
            </span>
            <span className="flex items-center gap-3">
              {pct}%
              {finished > 0 && (
                <button type="button" onClick={() => resetDone(slug)} className="ns-reveal">
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                  <Tx t={labels.reset} />
                </button>
              )}
            </span>
          </div>
          <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            <span style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="ns-panel soft">
          <h3 className="ns-label">
            <Tx t={labels.prep} />
          </h3>
          <ul className="ns-bullets">
            {practice.prep.map((t, i) => (
              <li key={i}>
                <Tx t={t} />
              </li>
            ))}
          </ul>
        </div>

        <p className="ns-hint">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            <Tx t={labels.supplement} /> <Tx t={labels.menuNote} />
          </span>
        </p>
      </section>

      {practice.exercises.map((ex, i) => (
        <ExerciseView key={i} n={i + 1} ex={ex} slug={slug} labels={labels} />
      ))}
    </>
  );
}

function ExerciseView({ n, ex, slug, labels }: { n: number; ex: Exercise; slug: string; labels: NsLabels }) {
  const done = useNetsuiteStore((s) => s.done);
  const toggle = useNetsuiteStore((s) => s.toggleDone);
  const total = ex.steps.length + ex.check.length;
  const count =
    ex.steps.filter((_, i) => done[stepKey(slug, n, "s", i)]).length +
    ex.check.filter((_, i) => done[stepKey(slug, n, "c", i)]).length;
  const complete = count === total;

  return (
    <section id={`ex${n}`} data-ns-slide className="ns-slide" aria-labelledby={`ex${n}-t`}>
      <header className="ns-head">
        <div className="min-w-0">
          <p className="ns-num">{String(n).padStart(2, "0")}</p>
          <h2 id={`ex${n}-t`} className="ns-title">
            <Tx t={ex.title} />
          </h2>
          <div className="ns-meta">
            <span>
              <Clock className="h-3.5 w-3.5" aria-hidden />
              {ex.minutes}
              <Tx t={labels.minutes} />
            </span>
            <span>
              <Tx t={labels.related} />:
              {ex.slides.map((sn) => (
                <Link key={sn} href={`/netsuite/${slug}#s${sn}`} className="chip">
                  {String(sn).padStart(2, "0")}
                </Link>
              ))}
            </span>
          </div>
        </div>
        <span className={cn("ns-step ns-count", complete && "ok")}>
          {complete ? <Check className="h-4 w-4" aria-hidden /> : `${count}/${total}`}
        </span>
      </header>

      <div className="ns-goal-line">
        <Target className="h-5 w-5 shrink-0" aria-hidden />
        <div>
          <p className="ns-label">
            <Tx t={labels.goal} />
          </p>
          <p>
            <Tx t={ex.goal} />
          </p>
        </div>
      </div>

      <div className="ns-panel">
        <h3 className="ns-label ink">
          <Tx t={labels.steps} />
        </h3>
        <ol className="ns-tasks">
          {ex.steps.map((st, i) => {
            const key = stepKey(slug, n, "s", i);
            return (
              <li key={i} className={cn(done[key] && "done")}>
                <CheckBox on={!!done[key]} onClick={() => toggle(key)} label={`${i + 1}`} />
                <div className="min-w-0 flex-1">
                  <Tx t={st.t} />
                  {st.path && (
                    // Menu NetSuite tiếng Nhật (tên tiếng Anh trong ngoặc): giữ nguyên ở cả hai ngôn ngữ
                    <p className="ns-path" lang="ja">
                      <Jp t={st.path} vi={false} className="ns-tx" />
                    </p>
                  )}
                  {st.note && (
                    <p className="ns-tip">
                      <Tx t={st.note} />
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {ex.cases && (
        <div className="ns-panel">
          <h3 className="ns-label ink">
            <Tx t={labels.cases} />
          </h3>
          <div className="ns-quiz">
            {ex.cases.map((c, i) => (
              <CaseRow key={i} n={i + 1} q={c.q} a={c.a} label={labels.answer} />
            ))}
          </div>
        </div>
      )}

      <div className="ns-panel soft">
        <h3 className="ns-label">
          <Tx t={labels.check} />
        </h3>
        <ul className="ns-tasks">
          {ex.check.map((t, i) => {
            const key = stepKey(slug, n, "c", i);
            return (
              <li key={i} className={cn(done[key] && "done")}>
                <CheckBox on={!!done[key]} onClick={() => toggle(key)} />
                <div className="min-w-0 flex-1">
                  <Tx t={t} />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function CheckBox({ on, onClick, label }: { on: boolean; onClick: () => void; label?: string }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} onClick={onClick} className={cn("ns-check", on && "on")} aria-label={label ? `Bước ${label}` : "Đã kiểm tra"}>
      {on ? <Check className="h-4 w-4" aria-hidden /> : label}
    </button>
  );
}

function CaseRow({ n, q, a, label }: { n: number; q: T; a: T; label: T }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="row">
      <div className="q">
        <span className="qn">{n}</span>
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
