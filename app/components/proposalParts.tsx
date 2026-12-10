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
    const last = schedules.leng