"use client";

import Link from "next/link";
import { forwardRef, useState } from "react";
import { MAX_NAME_LENGTH, type ProposalStatus, type ProposalType } from "@/app/lib/proposalStatus";
import type { MilestonePlan } from "@/app/lib/milestonePlan";
import type { Criterion, JobFact, ScreeningAnswer } from "@/app/lib/proposalOutput";
import { PROPOSALS_CHANGED } from "./AppShell";
import { ErrorNote, formatDateTime, formatRef, StatusBadge, useRememberedName } from "./proposalParts";
import { IconArrowRight, IconCheck, IconSend } from "./icons";

export type SentProposalPayload = {
  profile: string;
  jobText: string;
  analysis: string;
  matchScore: number | null;
  verdict: { criteria: Criterion[]; redFlags: string[]; facts: JobFact[] };
  proposalType: ProposalType;
  coverLetter: string;
  milestonePlan: MilestonePlan | null;
  jobQuestions: string[];
  screeningAnswers: ScreeningAnswer[];
};

type Duplicate = {
  id: string;
  refNumber: number;
  jobTitle: string;
  profileName: string;
  sentBy: string;
  sentAt: string;
  status: ProposalStatus;
};

/** First Upwork link in the pasted post, if any. */
export function findJobUrl(jobText: string): string {
  return jobText.match(/https?:\/\/(?:www\.)?upwork\.com\/[^\s)"'<>]+/i)?.[0] ?? "";
}

const MarkSentPanel = forwardRef<
  HTMLDivElement,
  {
    payload: SentProposalPayload;
    defaultTitle: string;
    defaultUrl: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }
>(function MarkSentPanel({ payload, defaultTitle, defaultUrl, open, onOpenChange }, ref) {
  const [jobTitle, setJobTitle] = useState(defaultTitle);
  const [jobUrl, setJobUrl] = useState(defaultUrl);
  const [sentBy, setSentBy] = useRememberedName();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [duplicates, setDuplicates] = useState<Duplicate[]>([]);
  const [saved, setSaved] = useState<{ id: string; refNumber: number } | null>(null);

  const save = async (force: boolean) => {
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, jobTitle, jobUrl, sentBy, force }),
      });
      const data = await res.json();
      if (res.status === 409) {
        setDuplicates(data.duplicates ?? []);
        return;
      }
      if (!res.ok) throw new Error(data.error || "Could not save the bid. Try again.");
      setDuplicates([]);
      setSaved({ id: data.id, refNumber: data.refNumber });
      window.dispatchEvent(new Event(PROPOSALS_CHANGED));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the bid. Try again.");
    } finally {
      setSaving(false);
    }
  };

  if (saved) {
    return (
      <div ref={ref} className="flex flex-wrap items-center gap-3 rounded-lg bg-form-tint px-5 py-4">
        <IconCheck size={20} className="text-form" />
        <p className="flex-1 text-[15px] text-ink">
          Filed as <b className="font-mono">{formatRef(saved.refNumber)}</b> with status Sent.
        </p>
        <Link href={`/crm/${saved.id}`} className="btn-secondary">
          Open bid <IconArrowRight size={16} />
        </Link>
      </div>
    );
  }

  if (!open) {
    return (
      <div ref={ref} className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-rule-strong px-5 py-4">
        <p className="flex-1 text-[15px] text-ink-2">Submitted it on Upwork? File the bid to track replies.</p>
        <button type="button" onClick={() => onOpenChange(true)} className="btn-primary">
          <IconSend size={16} /> Proposal sent
        </button>
      </div>
    );
  }

  const canSave = Boolean(jobTitle.trim() && sentBy.trim()) && !saving;

  return (
    <div ref={ref} className="rounded-lg border border-form/40 bg-sheet shadow-sheet">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canSave) save(false);
        }}
        className="flex flex-col gap-4 p-5"
      >
        <div>
          <h3 className="text-base font-bold text-ink">File this bid</h3>
          <p className="mt-0.5 text-sm text-ink-3">
            Saves the letter, milestones and answers exactly as sent, with status Sent.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className="field-label">Job title</span>
            <input className="field" value={jobTitle} maxLength={300} required onChange={(e) => setJobTitle(e.target.value)} />
          </label>
          <label>
            <span className="field-label">Job link</span>
            <input
              className="field"
              value={jobUrl}
              inputMode="url"
              placeholder="https://www.upwork.com/jobs/~01…"
              onChange={(e) => setJobUrl(e.target.value)}
            />
            <span className="field-hint">Used to catch the same job being filed twice.</span>
          </label>
          <label>
            <span className="field-label">Sent by</span>
            <input
              className="field"
              value={sentBy}
              maxLength={MAX_NAME_LENGTH}
              required
              placeholder="Your name"
              onChange={(e) => setSentBy(e.target.value)}
            />
            <span className="field-hint">Remembered on this computer.</span>
          </label>
        </div>

        {error && <ErrorNote>{error}</ErrorNote>}

        {duplicates.length > 0 ? (
          <div role="alert" className="rounded-md bg-interview-tint p-4">
            <p className="text-sm font-bold text-ink">This job is already filed</p>
            <ul className="mt-2 flex flex-col gap-2">
              {duplicates.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink">
                  <Link href={`/crm/${d.id}`} target="_blank" className="font-mono font-bold text-form underline">
                    {formatRef(d.refNumber)}
                  </Link>
                  <StatusBadge status={d.status} />
                  <span className="text-ink-2">
                    {formatDateTime(d.sentAt)} · {d.profileName} · {d.sentBy}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" disabled={saving} onClick={() => save(true)} className="btn-primary">
                {saving ? "Filing…" : "File it again anyway"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDuplicates([]);
                  onOpenChange(false);
                }}
                className="btn-secondary"
              >
                Don’t file
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => onOpenChange(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={!canSave} className="btn-primary">
              {saving ? "Filing…" : "File bid"}
            </button>
          </div>
        )}
      </form>
    </div>
  );
});

export default MarkSentPanel;
