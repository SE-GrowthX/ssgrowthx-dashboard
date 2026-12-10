"use client";
// Display pieces shared by the generator (app/page.tsx) and the CRM pages.

import { useCallback, useId, useRef, useState, useSyncExternalStore } from "react";
import { formatMilestone, type Milestone, type MilestonePlan } from "@/app/lib/milestonePlan";
import type { Criterion, JobFact, ScreeningAnswer } from "@/app/lib/proposalOutput";
import { STATUS_META, type ProposalStatus } from "@/app/lib/proposalStatus";
import { IconAlert, IconCheck, IconCopy } from "./icons";

// ---------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------

export function CopyButton({
  text,
  label = "Copy",
  variant = "secondary",
  className = "",
}: {
  text: string;
  label?: string;
  variant?: "primary" | "secondary" | "quiet";
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const base =
    variant === "primary" ? "btn-primary" : variant === "quiet" ? "btn-quiet btn-sm" : "btn-secondary btn-sm";
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        });
      }}
      className={`${base} ${copied ? "!border-form !text-form" : ""} ${className}`}
    >
      {copied ? <IconCheck size={15} /> : <IconCopy size={15} />}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}

/** A labelled value with its own copy control (milestone fields, etc.). */
function CopyField({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start gap-3 border-t border-rule-soft py-2.5 first:border-t-0">
      <dt className="w-28 shrink-0 pt-0.5 text-xs font-semibold text-ink-3">{label}</dt>
      <dd className={`min-w-0 flex-1 break-words text-[15px] text-ink ${mono ? "font-mono tabular" : ""}`}>
        {value}
      </dd>
      <CopyButton text={value} label="Copy" variant="quiet" className="-my-1" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Reference numbers
// ---------------------------------------------------------------------------

export function formatRef(refNumber: number | null | undefined) {
  return refNumber ? `BID-${String(refNumber).padStart(4, "0")}` : "BID-····";
}

// ---------------------------------------------------------------------------
// Verdict
// ---------------------------------------------------------------------------

export function VerdictStamp({ recommended, animate = true }: { recommended: boolean; animate?: boolean }) {
  const tone = recommended ? "border-stamp text-stamp" : "border-oxide text-oxide";
  return (
    <span
      className={`pointer-events-none inline-block -rotate-[8deg] select-none rounded-md border-[3px] px-2.5 py-1.5 text-center font-sans text-[15px] font-extrabold uppercase leading-none tracking-[0.12em] ${tone} ${
        animate ? "animate-stamp-in" : ""
      }`}
      style={{ boxShadow: "inset 0 0 0 2px #fff, inset 0 0 0 3.5px currentColor" }}
    >
      {recommended ? "Recommended" : "Not recommended"}
    </span>
  );
}

function CriterionRow({ c }: { c: Criterion }) {
  const ratio = c.score / c.max;
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold text-ink">{c.name}</span>
        <span className="font-mono text-[13px] tabular text-ink-2">
          {c.score}/{c.max}
        </span>
      </div>
      <div
        className="mt-1.5 h-1.5 rounded-full bg-rule-soft"
        role="meter"
        aria-label={c.name}
        aria-valuemin={0}
        aria-valuemax={c.max}
        aria-valuenow={c.score}
      >
        <div
          className={`h-full rounded-full ${ratio < 0.5 ? "bg-oxide" : "bg-form"}`}
          style={{ width: `${Math.round(ratio * 100)}%` }}
        />
      </div>
      {c.reason && <p className="mt-1.5 text-[13px] leading-snug text-ink-3">{c.reason}</p>}
    </li>
  );
}

export function VerdictPanel({
  score,
  recommended,
  criteria,
  redFlags,
  facts,
  animate = true,
}: {
  score: number | null;
  recommended: boolean;
  criteria: Criterion[];
  redFlags: string[];
  facts: JobFact[];
  animate?: boolean;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-ink-3">Match score</div>
          <div className="mt-1 font-mono text-[64px] font-bold leading-none tracking-tight tabular text-ink">
            {score ?? "–"}
            <span className="ml-1 text-xl font-medium text-ink-3">/100</span>
          </div>
        </div>
        <div className="pt-4">
          <VerdictStamp recommended={recommended} animate={animate} />
        </div>
      </div>

      {criteria.length > 0 && (
        <ul className="flex flex-col gap-4" aria-label="Score breakdown">
          {criteria.map((c) => (
            <CriterionRow key={c.name} c={c} />
          ))}
        </ul>
      )}

      {redFlags.length > 0 && (
        <div className="rounded-md bg-oxide-tint px-3.5 py-3">
          <div className="flex items-center gap-2 text-sm font-bold text-oxide">
            <IconAlert size={16} />
            {redFlags.length === 1 ? "Red flag" : `${redFlags.length} red flags`}
          </div>
          <ul className="mt-1.5 flex flex-col gap-1 text-[13px] leading-snug text-ink">
            {redFlags.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      )}

      {facts.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-rule-soft pt-5">
          {facts.map((f) => (
            <div key={f.label} className="min-w-0">
              <dt className="text-xs font-semibold text-ink-3">{f.label}</dt>
              <dd className="mt-0.5 break-words text-sm text-ink">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Schedules: lettered tabs (A cover letter, B milestones, C screening)
// ---------------------------------------------------------------------------

export type Schedule = {
  id: string;
  letter: string;
  label: string;
  count?: number;
  content: React.ReactNode;
};

export function Schedules({
  schedules,
  active,
  onChange,
}: {
  schedules: Schedule[];
  active?: string;
  onChange?: (id: string) => void;
}) {
  const uid = useId();
  const [own, setOwn] = useState(schedules[0]?.id);
  const current = schedules.find((s) => s.id === (active ?? own)) ?? schedules[0];
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const select = (id: string) => (onChange ? onChange(id) : setOwn(id));

  if (!current) return null;

  const onKey = (e: React.KeyboardEvent, index: number) => {
    const last = schedules.length - 1;
    const next =
      e.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : e.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    select(schedules[next].id);
    refs.current[next]?.focus();
  };

  return (
    <div>
      <div role="tablist" aria-label="Proposal schedules" className="flex gap-1 overflow-x-auto border-b-2 border-manila">
        {schedules.map((s, i) => {
          const on = s.id === current.id;
          return (
            <button
              key={s.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${uid}-tab-${s.id}`}
              aria-selected={on}
              aria-controls={`${uid}-panel-${s.id}`}
              tabIndex={on ? 0 : -1}
              onClick={() => select(s.id)}
              onKeyDown={(e) => onKey(e, i)}
              className={`flex items-center gap-2 whitespace-nowrap rounded-t-md px-4 py-2.5 text-sm font-bold transition-colors ${
                on ? "bg-manila text-ink" : "text-ink-2 hover:bg-manila-soft hover:text-ink"
              }`}
            >
              <span className={`font-mono text-xs ${on ? "text-manila-ink" : "text-ink-3"}`}>{s.letter}</span>
              {s.label}
              {s.count !== undefined && (
                <span className="font-mono text-xs font-medium tabular text-ink-3">{s.count}</span>
              )}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`${uid}-panel-${current.id}`}
        aria-labelledby={`${uid}-tab-${current.id}`}
        key={current.id}
        className="animate-sheet-in rounded-b-lg border border-t-0 border-rule bg-sheet p-5 sm:p-6"
      >
        {current.content}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Schedule contents
// ---------------------------------------------------------------------------

export function CoverLetter({ text, jobQuestions = [] }: { text: string; jobQuestions?: string[] }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-3">
          {text.trim().split(/\s+/).length} words · paste into the cover letter field
        </p>
        <CopyButton text={text} label="Copy cover letter" variant="primary" />
      </div>
      <div className="max-w-[72ch] whitespace-pre-wrap text-[15.5px] leading-[1.65] text-ink">{text}</div>
      {jobQuestions.length > 0 && (
        <details className="rounded-md border border-rule-soft bg-paper px-4 py-3 text-sm">
          <summary className="cursor-pointer font-semibold text-ink">
            Answers {jobQuestions.length} question{jobQuestions.length === 1 ? "" : "s"} from the job post
          </summary>
          <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-ink-2">
            {jobQuestions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function MilestoneBlock({ milestone, index }: { milestone: Milestone; index: number }) {
  return (
    <section className="rounded-lg border border-rule" aria-label={`Milestone ${index + 1}`}>
      <header className="flex flex-wrap items-center gap-3 border-b border-rule-soft px-4 py-3">
        <span className="font-mono text-xs font-bold text-manila-ink">M{index + 1}</span>
        <h4 className="min-w-0 flex-1 text-[15px] font-bold text-ink">{milestone.name}</h4>
        <span className="font-mono text-sm tabular text-ink-2">
          {milestone.timelineDays}d · <b className="text-ink">${milestone.amount.toLocaleString("en-US")}</b>
        </span>
        <CopyButton text={formatMilestone(milestone, index)} label="Copy block" />
      </header>
      <dl className="px-4 py-1">
        <CopyField label="Name" value={milestone.name} />
        <CopyField label="Title" value={milestone.title} />
        <CopyField label="Short title" value={milestone.shortTitle} />
        <CopyField label="Timeline (days)" value={String(milestone.timelineDays)} mono />
        <CopyField label="Amount (USD)" value={String(milestone.amount)} mono />
      </dl>
    </section>
  );
}

export function MilestonePlanView({ plan }: { plan: MilestonePlan }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[15px] text-ink">
          <b className="font-mono tabular">${plan.totalPrice.toLocaleString("en-US")}</b> over{" "}
          <b className="font-mono tabular">{plan.totalDays}</b> day{plan.totalDays === 1 ? "" : "s"} in{" "}
          {plan.milestones.length} milestone{plan.milestones.length === 1 ? "" : "s"}
        </p>
        {plan.pricingNote && <p className="text-sm text-ink-3">{plan.pricingNote}</p>}
      </div>

      {/* Each bar's length is its share of the total days. */}
      <div className="flex gap-1" aria-hidden="true">
        {plan.milestones.map((m, i) => (
          <div key={i} className="min-w-0" style={{ flexGrow: m.timelineDays, flexBasis: 0 }}>
            <div className={`h-2 rounded-sm ${i % 2 ? "bg-form/60" : "bg-form"}`} />
            <div className="mt-1.5 truncate font-mono text-xs tabular text-ink-3">
              M{i + 1} · {m.timelineDays}d
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-4">
        {plan.milestones.map((m, i) => (
          <MilestoneBlock key={i} milestone={m} index={i} />
        ))}
      </div>
    </div>
  );
}

export function ScreeningList({ answers }: { answers: ScreeningAnswer[] }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink-3">Each answer goes into its own field on the proposal form.</p>
      <ol className="flex flex-col gap-4">
        {answers.map((qa, i) => (
          <li key={i} className="rounded-lg border border-rule">
            <div className="flex items-start gap-3 border-b border-rule-soft px-4 py-3">
              <span className="pt-0.5 font-mono text-xs font-bold text-manila-ink">Q{i + 1}</span>
              <p className="min-w-0 flex-1 text-[15px] font-semibold text-ink">{qa.question}</p>
              <CopyButton text={qa.answer} label="Copy answer" />
            </div>
            <p className="max-w-[72ch] whitespace-pre-wrap px-4 py-3 text-[15px] leading-relaxed text-ink">
              {qa.answer}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Build the lettered schedules for a proposal; letters follow what exists. */
export function buildSchedules({
  coverLetter,
  jobQuestions,
  milestonePlan,
  screeningAnswers,
}: {
  coverLetter: string;
  jobQuestions: string[];
  milestonePlan: MilestonePlan | null;
  screeningAnswers: ScreeningAnswer[];
}): Schedule[] {
  const list: Omit<Schedule, "letter">[] = [
    { id: "letter", label: "Cover letter", content: <CoverLetter text={coverLetter} jobQuestions={jobQuestions} /> },
  ];
  if (milestonePlan) {
    list.push({
      id: "milestones",
      label: "Milestones",
      count: milestonePlan.milestones.length,
      content: <MilestonePlanView plan={milestonePlan} />,
    });
  }
  if (screeningAnswers.length > 0) {
    list.push({
      id: "screening",
      label: "Screening",
      count: screeningAnswers.length,
      content: <ScreeningList answers={screeningAnswers} />,
    });
  }
  return list.map((s, i) => ({ ...s, letter: String.fromCharCode(65 + i) }));
}

// ---------------------------------------------------------------------------
// Status
// ---------------------------------------------------------------------------

export function StatusBadge({ status }: { status: ProposalStatus }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${meta.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------

const NAME_KEY = "proposal-bot:user-name";
const nameListeners = new Set<() => void>();
let memoryName = ""; // fallback when localStorage is blocked

function readName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? memoryName;
  } catch {
    return memoryName;
  }
}

function subscribeName(listener: () => void) {
  nameListeners.add(listener);
  const onStorage = (e: StorageEvent) => e.key === NAME_KEY && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    nameListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * There is no login yet, so "sent by" / "changed by" is a name the user types
 * once; it is remembered in this browser only.
 */
export function useRememberedName(): [string, (name: string) => void] {
  const name = useSyncExternalStore(subscribeName, readName, () => "");
  const update = useCallback((value: string) => {
    memoryName = value;
    try {
      localStorage.setItem(NAME_KEY, value);
    } catch {
      // blocked storage: keep it in memory for this tab
    }
    nameListeners.forEach((l) => l());
  }, []);
  return [name, update];
}

const noopSubscribe = () => () => {};

/** window.location.origin on the client, "" during server render. */
export function useOrigin(): string {
  return useSyncExternalStore(noopSubscribe, () => window.location.origin, () => "");
}

export function formatDateTime(value: string | Date) {
  return new Date(value).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDate(value: string | Date) {
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-2 rounded-md bg-oxide-tint px-3.5 py-3 text-sm text-ink">
      <IconAlert size={16} className="mt-0.5 shrink-0 text-oxide" />
      <div>{children}</div>
    </div>
  );
}
