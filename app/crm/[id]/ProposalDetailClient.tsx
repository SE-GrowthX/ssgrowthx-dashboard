"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CopyButton,
  formatDateTime,
  JobQuestionsNote,
  MilestonePlanSection,
  ScreeningSection,
  StatusBadge,
  useOrigin,
  useRememberedName,
} from "@/app/components/proposalParts";
import type { MilestonePlan } from "@/app/lib/milestonePlan";
import type { ScreeningAnswer } from "@/app/lib/proposalOutput";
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
  profileName: string;
  jobTitle: string;
  jobUrl: string | null;
  jobText: string;
  analysis: string;
  matchScore: number | null;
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

function StatusControls({
  proposal,
  onUpdated,
}: {
  proposal: SentProposal;
  onUpdated: (p: SentProposal) => void;
}) {
  const [target, setTarget] = useState<ProposalStatus | null>(null);
  const [note, setNote] = useState("");
  const [name, setName] = useRememberedName();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const currentStep = PIPELINE_STEPS.indexOf(proposal.status as (typeof PIPELINE_STEPS)[number]);
  const isOutcome = currentStep === -1;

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
      if (!res.ok) throw new Error(data.error || "Failed to update status");
      onUpdated(data);
      setTarget(null);
      setNote("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update status");
    } finally {
      setSaving(false);
    }
  };

  const chip = (s: ProposalStatus, done: boolean) => {
    const current = proposal.status === s;
    const selected = target === s;
    return (
      <button
        key={s}
        type="button"
        disabled={current || saving}
        onClick={() => setTarget(selected ? null : s)}
        aria-pressed={selected}
        title={STATUS_META[s].description}
        className={`text-sm font-semibold px-3 py-1.5 rounded-lg border transition-colors ${
          current
            ? "bg-blue-600 border-blue-600 text-white cursor-default"
            : selected
              ? "bg-blue-50 border-blue-600 text-blue-800 ring-2 ring-blue-200 cursor-pointer"
              : done
                ? "bg-blue-50 border-blue-200 text-blue-800 hover:border-blue-500 cursor-pointer"
                : "bg-white border-gray-300 text-gray-700 hover:border-blue-500 cursor-pointer"
        }`}
      >
        {STATUS_META[s].label}
      </button>
    );
  };

  return (
    <section className="bg-white border border-gray-200 rounded-xl p-5 mb-6" aria-labelledby="status-h">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 id="status-h" className="text-base font-bold text-gray-900">
          Status
        </h2>
        <span className="text-xs text-gray-500">
          Last changed {formatDateTime(proposal.statusChangedAt)}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        {PIPELINE_STEPS.map((s, i) => (
          <span key={s} className="flex items-center gap-2">
            {chip(s, isOutcome || i < currentStep)}
            {i < PIPELINE_STEPS.length - 1 && <span className="text-gray-300" aria-hidden>→</span>}
          </span>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 mb-1">
        <span className="text-xs font-bold uppercase tracking-wider text-gray-500 mr-1">Outcome</span>
        {OUTCOMES.map((s) => chip(s, false))}
      </div>

      {target && (
        <form
          className="mt-4 pt-4 border-t border-gray-100 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) submit();
          }}
        >
          <p className="text-sm text-gray-800">
            Change <StatusBadge status={proposal.status} /> to <StatusBadge status={target} />
          </p>
          <div className="grid sm:grid-cols-[200px_1fr] gap-3">
            <label className="block">
              <span className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                Your name *
              </span>
              <input
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-black"
                value={name}
                required
                maxLength={MAX_NAME_LENGTH}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="block">
              <span className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                Note (optional)
              </span>
              <input
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-black"
                value={note}
                maxLength={1000}
                placeholder="e.g. Client asked for a call on Friday"
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          </div>
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
              {error}
            </div>
          )}
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setTarget(null)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold px-5 py-2 rounded-lg cursor-pointer"
            >
              {saving ? "Saving..." : "Update status"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function History({ entries }: { entries: HistoryEntry[] }) {
  return (
    <section className="bg-white border border-gray-200 rounded-xl p-5 mb-6" aria-labelledby="history-h">
      <h2 id="history-h" className="text-base font-bold text-gray-900 mb-3">
        History
      </h2>
      <ol className="space-y-3">
        {entries.map((h) => (
          <li key={h.id} className="flex gap-3 text-sm">
            <span className="mt-1.5 w-2 h-2 rounded-full bg-blue-500 shrink-0" aria-hidden />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {h.fromStatus ? (
                  <>
                    <StatusBadge status={h.fromStatus} />
                    <span className="text-gray-400" aria-label="to">→</span>
                    <StatusBadge status={h.toStatus} />
                  </>
                ) : (
                  <span className="font-semibold text-gray-900">Marked as sent</span>
                )}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                {formatDateTime(h.changedAt)} · {h.changedBy}
              </div>
              {h.note && <p className="text-gray-700 mt-1">{h.note}</p>}
            </div>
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
        if (!r.ok) throw new Error(r.status === 404 ? "Proposal not found" : data.error || "Failed to load");
        setProposal(data);
      })
      .catch((e) => setError(e.message || "Failed to load"));
  }, [id]);

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="bg-white border border-gray-200 rounded-xl p-8 text-center max-w-sm">
          <p className="font-semibold text-gray-900 mb-4">{error}</p>
          <Link href="/crm" className="text-sm font-semibold text-blue-700 hover:text-blue-900">
            ← Back to sent proposals
          </Link>
        </div>
      </div>
    );
  }

  if (!proposal) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const meta: [string, React.ReactNode][] = [
    ["Profile", proposal.profileName],
    ["Type", proposal.proposalType === "MILESTONE" ? "By Milestone" : "By Project"],
    ["Match score", proposal.matchScore ?? "—"],
    ["Sent", `${formatDateTime(proposal.sentAt)} by ${proposal.sentBy}`],
  ];

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 pb-16">
      <header className="bg-white border-b border-gray-200 px-4 md:px-6 py-4">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <Link href="/crm" className="text-sm font-semibold text-blue-700 hover:text-blue-900">
            ← All sent proposals
          </Link>
          {pageUrl && <CopyButton text={pageUrl} label="Copy link to this record" />}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 md:px-6 pt-6">
        <div className="mb-6">
          <div className="flex flex-wrap items-start gap-3 mb-3">
            <h1 className="text-2xl font-extrabold text-gray-900 grow min-w-0 break-words">
              {proposal.jobTitle}
            </h1>
            <StatusBadge status={proposal.status} />
          </div>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            {meta.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs font-bold uppercase tracking-wider text-gray-500">{k}</dt>
                <dd className="text-gray-900">{v}</dd>
              </div>
            ))}
          </dl>
          {proposal.jobUrl && (
            <a
              href={proposal.jobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block mt-3 text-sm font-semibold text-blue-700 hover:text-blue-900 break-all"
            >
              Open job post ↗
            </a>
          )}
        </div>

        <StatusControls proposal={proposal} onUpdated={setProposal} />

        <section className="mb-6" aria-labelledby="letter-h">
          <h2 id="letter-h" className="text-base font-bold text-gray-900 mb-3">
            Cover letter
          </h2>
          <div className="relative">
            <CopyButton text={proposal.coverLetter} className="absolute top-2 right-4" />
            <pre className="whitespace-pre-wrap font-mono text-sm text-black bg-white border border-gray-300 rounded-lg p-4 pr-20">
              {proposal.coverLetter}
            </pre>
          </div>
        </section>

        <JobQuestionsNote questions={proposal.jobQuestions ?? []} />
        {proposal.milestonePlan && <MilestonePlanSection plan={proposal.milestonePlan} />}
        <ScreeningSection answers={proposal.screeningAnswers ?? []} />

        <History entries={proposal.history} />

        <details className="bg-white border border-gray-200 rounded-xl p-5 mb-4">
          <summary className="cursor-pointer font-bold text-gray-900">Analysis</summary>
          <pre className="mt-3 whitespace-pre-wrap font-sans text-sm text-gray-800">{proposal.analysis}</pre>
        </details>
        <details className="bg-white border border-gray-200 rounded-xl p-5">
          <summary className="cursor-pointer font-bold text-gray-900">Original job post</summary>
          <pre className="mt-3 whitespace-pre-wrap font-sans text-sm text-gray-800">{proposal.jobText}</pre>
        </details>
      </main>
    </div>
  );
}
