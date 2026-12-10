"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageBar, PROPOSALS_CHANGED } from "@/app/components/AppShell";
import {
  buildSchedules,
  CopyButton,
  ErrorNote,
  formatDateTime,
  formatRef,
  Schedules,
  StatusBadge,
  useOrigin,
  useRememberedName,
  VerdictPanel,
} from "@/app/components/proposalParts";
import { IconArrowLeft, IconCheck, IconExternal } from "@/app/components/icons";
import type { MilestonePlan } from "@/app/lib/milestonePlan";
import type { Criterion, JobFact, ScreeningAnswer } from "@/app/lib/proposalOutput";
import {
  MAX_NAME_LENGTH,
  OUTCOMES,
  PIPELINE_STEPS,
  STATUS_META,
  type ProposalStatus,
  type ProposalType,
} from "@/app/lib/proposalStatus";

type HistoryEntry = {
  id: string;
  fromStatus: ProposalStatus | null;
  toStatus: ProposalStatus;
  changedBy: string;
  note: string | null;
  changedAt: string;
};

type SentProposal = {
  id: string;
  refNumber: number;
  profileName: string;
  jobTitle: string;
  jobUrl: string | null;
  jobText: string;
  analysis: string;
  matchScore: number | null;
  verdict: { criteria?: Criterion[]; redFlags?: string[]; facts?: JobFact[] } | null;
  proposalType: ProposalType;
  coverLetter: string;
  milestonePlan: MilestonePlan | null;
  jobQuestions: string[] | null;
  screeningAnswers: ScreeningAnswer[] | null;
  sentBy: string;
  sentAt: string;
  status: ProposalStatus;
  statusChangedAt: string;
  history: HistoryEntry[];
};

function StatusControls({ proposal, onUpdated }: { proposal: SentProposal; onUpdated: (p: SentProposal) => void }) {
  const [target, setTarget] = useState<ProposalStatus | null>(null);
  const [note, setNote] = useState("");
  const [name, setName] = useRememberedName();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const stepIndex = PIPELINE_STEPS.indexOf(proposal.status as (typeof PIPELINE_STEPS)[number]);
  const inOutcome = stepIndex === -1;

  const submit = async () => {
    if (!target) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/proposals/${proposal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: target, changedBy: name, note }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update the status.");
      onUpdated(data);
      setTarget(null);
      setNote("");
      window.dispatchEvent(new Event(PROPOSALS_CHANGED));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the status.");
    } finally {
      setSaving(false);
    }
  };

  const pick = (s: ProposalStatus) => setTarget((t) => (t === s ? null : s));

  return (
    <section className="panel p-5" aria-labelledby="status-h">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="status-h" className="text-base font-bold text-ink">
          Status
        </h2>
        <span className="text-xs text-ink-3">changed {formatDateTime(proposal.statusChangedAt)}</span>
      </div>

      <ol className="flex flex-col">
        {PIPELINE_STEPS.map((s, i) => {
          const current = proposal.status === s;
          const done = inOutcome || i < stepIndex;
          const selected = target === s;
          return (
            <li key={s} className="relative flex gap-3 pb-1">
              {i < PIPELINE_STEPS.length - 1 && (
                <span
                  className={`absolute left-[11px] top-7 h-[calc(100%-20px)] w-0.5 ${done ? "bg-form" : "bg-rule"}`}
                  aria-hidden="true"
                />
              )}
              <button
                type="button"
                disabled={current || saving}
                onClick={() => pick(s)}
                aria-pressed={selected}
                aria-current={current ? "step" : undefined}
                className={`group flex flex-1 items-center gap-3 rounded-md py-1.5 pr-2 text-left transition-colors ${
                  current ? "cursor-default" : "hover:bg-paper"
                } ${selected ? "bg-form-tint" : ""}`}
              >
                <span
                  className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                    current
                      ? "border-form bg-form text-white"
                      : done
                        ? "border-form bg-sheet text-form"
                        : selected
                          ? "border-form bg-sheet"
                          : "border-rule-strong bg-sheet"
                  }`}
                  aria-hidden="true"
                >
                  {(current || done) && <IconCheck size={13} strokeWidth={3} />}
                </span>
                <span className="flex-1">
                  <span className={`block text-sm font-bold ${current ? "text-form" : "text-ink"}`}>
                    {STATUS_META[s].label}
                  </span>
                  <span className="block text-xs text-ink-3">{STATUS_META[s].description}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-4 border-t border-rule-soft pt-4">
        <div className="mb-2 text-xs font-semibold text-ink-3">Outcome</div>
        <div className="flex flex-wrap gap-2">
          {OUTCOMES.map((s) => {
            const current = proposal.status === s;
            const selected = target === s;
            return (
              <button
                key={s}
                type="button"
                disabled={current || saving}
                onClick={() => pick(s)}
                aria-pressed={selected}
                title={STATUS_META[s].description}
                className={`rounded-md border px-3 py-1.5 text-sm font-semibold transition-colors ${
                  current
                    ? `${STATUS_META[s].badge} cursor-default border-transparent`
                    : selected
                      ? "border-form bg-form-tint text-form"
                      : "border-rule-strong bg-sheet text-ink hover:border-ink-3"
                }`}
              >
                {STATUS_META[s].label}
              </button>
            );
          })}
        </div>
      </div>

      {target && (
        <form
          className="mt-4 flex animate-sheet-in flex-col gap-3 rounded-md bg-paper p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) submit();
          }}
        >
          <p className="flex flex-wrap items-center gap-2 text-sm text-ink">
            Move from <StatusBadge status={proposal.status} /> to <StatusBadge status={target} />
          </p>
          <label>
            <span className="field-label">Your name</span>
            <input
              className="field"
              value={name}
              required
              maxLength={MAX_NAME_LENGTH}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            <span className="field-label">Note (optional)</span>
            <input
              className="field"
              value={note}
              maxLength={1000}
              placeholder="e.g. Client asked for a call on Friday"
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          {error && <ErrorNote>{error}</ErrorNote>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTarget(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving || !name.trim()} className="btn-primary">
              {saving ? "Saving…" : "Update status"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function History({ entries }: { entries: HistoryEntry[] }) {
  return (
    <section className="panel p-5" aria-labelledby="history-h">
      <h2 id="history-h" className="mb-4 text-base font-bold text-ink">
        History
      </h2>
      <ol className="flex flex-col gap-4">
        {entries.map((h) => (
          <li key={h.id} className="text-sm">
            <div className="flex flex-wrap items-center gap-2">
              {h.fromStatus ? (
                <>
                  <StatusBadge status={h.fromStatus} />
                  <span className="text-ink-3" aria-label="to">
                    →
                  </span>
                  <StatusBadge status={h.toStatus} />
                </>
              ) : (
                <span className="font-semibold text-ink">Filed as sent</span>
              )}
            </div>
            <div className="mt-1 text-xs text-ink-3">
              {formatDateTime(h.changedAt)} · {h.changedBy}
            </div>
            {h.note && <p className="mt-1 text-ink-2">{h.note}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function ProposalDetailClient({ id }: { id: string }) {
  const [proposal, setProposal] = useState<SentProposal | null>(null);
  const [error, setError] = useState("");
  const origin = useOrigin();
  const pageUrl = origin ? `${origin}/crm/${id}` : "";

  useEffect(() => {
    fetch(`/api/proposals/${encodeURIComponent(id)}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(r.status === 404 ? "This bid doesn’t exist or was removed." : data.error || "Could not load the bid.");
        setProposal(data);
      })
      .catch((e) => setError(e.message || "Could not load the bid."));
  }, [id]);

  const back = (
    <Link href="/crm" className="btn-quiet -ml-2" aria-label="All sent bids">
      <IconArrowLeft size={18} />
      <span className="hidden sm:inline">Sent bids</span>
    </Link>
  );

  if (error) {
    return (
      <>
        <PageBar title="Bid not found" leading={back} />
        <div className="mx-auto max-w-xl px-4 py-12 sm:px-8">
          <ErrorNote>{error}</ErrorNote>
        </div>
      </>
    );
  }

  if (!proposal) {
    return (
      <>
        <PageBar title="Loading bid…" leading={back} />
        <div className="mx-auto grid max-w-[1320px] gap-6 px-4 py-6 sm:px-8 lg:grid-cols-[360px_1fr]" aria-hidden="true">
          <div className="h-80 animate-pulse rounded-lg bg-rule-soft" />
          <div className="h-[28rem] animate-pulse rounded-lg bg-rule-soft" />
        </div>
      </>
    );
  }

  const v = proposal.verdict ?? {};

  return (
    <>
      <PageBar title={proposal.jobTitle} leading={back}>
        <StatusBadge status={proposal.status} />
        {pageUrl && <CopyButton text={pageUrl} label="Copy link" />}
      </PageBar>

      <div className="border-b border-rule bg-sheet px-4 pb-4 sm:px-8">
        <dl className="mx-auto flex max-w-[1320px] flex-wrap gap-x-8 gap-y-2 text-sm">
          <div>
            <dt className="sr-only">Reference</dt>
            <dd className="font-mono font-bold text-form">{formatRef(proposal.refNumber)}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="text-ink-3">Profile</dt>
            <dd className="font-semibold text-ink">{proposal.profileName}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="text-ink-3">Format</dt>
            <dd className="font-semibold text-ink">{proposal.proposalType === "MILESTONE" ? "By milestone" : "By project"}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="text-ink-3">Sent</dt>
            <dd className="text-ink">
              {formatDateTime(proposal.sentAt)} by <b className="font-semibold">{proposal.sentBy}</b>
            </dd>
          </div>
          {proposal.jobUrl && (
            <div>
              <dt className="sr-only">Job post</dt>
              <dd>
                <a
                  href={proposal.jobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-form hover:underline"
                >
                  Open job on Upwork <IconExternal size={14} />
                </a>
              </dd>
            </div>
          )}
        </dl>
      </div>

      <div className="mx-auto grid max-w-[1320px] gap-6 px-4 py-6 sm:px-8 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-8">
        <aside className="flex flex-col gap-4">
          <StatusControls proposal={proposal} onUpdated={setProposal} />
          <History entries={proposal.history} />
          <section className="panel p-5" aria-label="Verdict at send time">
            <VerdictPanel
              animate={false}
              score={proposal.matchScore}
              recommended={(proposal.matchScore ?? 0) >= 70}
              criteria={v.criteria ?? []}
              redFlags={v.redFlags ?? []}
              facts={v.facts ?? []}
            />
          </section>
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          <Schedules
            schedules={buildSchedules({
              coverLetter: proposal.coverLetter,
              jobQuestions: proposal.jobQuestions ?? [],
              milestonePlan: proposal.milestonePlan,
              screeningAnswers: proposal.screeningAnswers ?? [],
            })}
          />
          <details className="panel px-5 py-4 text-sm">
            <summary className="cursor-pointer font-semibold text-ink">Full analysis</summary>
            <div className="mt-3 whitespace-pre-wrap leading-relaxed text-ink-2">{proposal.analysis}</div>
          </details>
          <details className="panel px-5 py-4 text-sm">
            <summary className="cursor-pointer font-semibold text-ink">Original job post</summary>
            <div className="mt-3 whitespace-pre-wrap leading-relaxed text-ink-2">{proposal.jobText}</div>
          </details>
        </div>
      </div>
    </>
  );
}
