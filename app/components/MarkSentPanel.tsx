"use client";

import Link from "next/link";
import { useState } from "react";
import { MAX_NAME_LENGTH, type ProposalStatus, type ProposalType } from "@/app/lib/proposalStatus";
import type { MilestonePlan } from "@/app/lib/milestonePlan";
import type { ScreeningAnswer } from "@/app/lib/proposalOutput";
import { formatDateTime, StatusBadge, useRememberedName } from "./proposalParts";

export type SentProposalPayload = {
  profile: string;
  jobText: string;
  analysis: string;
  matchScore: number | null;
  proposalType: ProposalType;
  coverLetter: string;
  milestonePlan: MilestonePlan | null;
  jobQuestions: string[];
  screeningAnswers: ScreeningAnswer[];
};

type Duplicate = {
  id: string;
  jobTitle: string;
  profileName: string;
  sentBy: string;
  sentAt: string;
  status: ProposalStatus;
};

const inputClass =
  "w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-blue-500";

/** First Upwork link in the pasted post, if any. */
export function findJobUrl(jobText: string): string {
  return jobText.match(/https?:\/\/(?:www\.)?upwork\.com\/[^\s)"'<>]+/i)?.[0] ?? "";
}

export default function MarkSentPanel({
  payload,
  defaultTitle,
  defaultUrl,
}: {
  payload: SentProposalPayload;
  defaultTitle: string;
  defaultUrl: string;
}) {
  const [open, setOpen] = useState(false);
  const [jobTitle, setJobTitle] = useState(defaultTitle);
  const [jobUrl, setJobUrl] = useState(defaultUrl);
  const [sentBy, setSentBy] = useRememberedName();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [duplicates, setDuplicates] = useState<Duplicate[]>([]);
  const [savedId, setSavedId] = useState<string | null>(null);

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
      if (!res.ok) throw new Error(data.error || "Failed to save");
      setDuplicates([]);
      setSavedId(data.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  if (savedId) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 rounded-lg p-4">
        <p className="text-sm font-semibold text-emerald-800">Saved to CRM as Sent.</p>
        <Link
          href={`/crm/${savedId}`}
          className="text-sm font-semibold text-emerald-800 underline hover:text-emerald-950"
        >
          Open record →
        </Link>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-5">
        <p className="text-sm text-gray-600">Submitted this on Upwork? Track it in the CRM.</p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold px-5 py-2.5 rounded-lg shadow-sm transition-colors cursor-pointer"
        >
          Proposal Sent
        </button>
      </div>
    );
  }

  const canSave = jobTitle.trim() && sentBy.trim() && !saving;

  return (
    <form
      className="border border-gray-300 rounded-lg p-5 bg-gray-50"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSave) save(false);
      }}
    >
      <h3 className="text-base font-bold text-gray-900 mb-4">Save sent proposal to CRM</h3>

      <div className="grid gap-3 mb-4">
        <label className="block">
          <span className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
            Job title *
          </span>
          <input
            className={inputClass}
            value={jobTitle}
            maxLength={300}
            required
            onChange={(e) => setJobTitle(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
            Job link
          </span>
          <input
            className={inputClass}
            value={jobUrl}
            inputMode="url"
            placeholder="https://www.upwork.com/jobs/~01…"
            onChange={(e) => setJobUrl(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
            Sent by (your name) *
          </span>
          <input
            className={inputClass}
            value={sentBy}
            maxLength={MAX_NAME_LENGTH}
            required
            onChange={(e) => setSentBy(e.target.value)}
          />
        </label>
      </div>

      {error && (
        <div className="mb-3 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
          {error}
        </div>
      )}

      {duplicates.length > 0 ? (
        <div className="p-4 bg-amber-50 border border-amber-300 rounded-lg" role="alert">
          <p className="text-sm font-semibold text-amber-900 mb-2">
            This job was already marked as sent:
          </p>
          <ul className="space-y-2 mb-4">
            {duplicates.map((d) => (
              <li key={d.id} className="text-sm text-gray-800 flex flex-wrap items-center gap-2">
                <StatusBadge status={d.status} />
                <span>
                  {formatDateTime(d.sentAt)} · {d.profileName} · by {d.sentBy}
                </span>
                <Link
                  href={`/crm/${d.id}`}
                  target="_blank"
                  className="text-blue-700 underline hover:text-blue-900"
                >
                  View
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => save(true)}
              className="bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2 rounded-lg cursor-pointer"
            >
              {saving ? "Saving..." : "Save anyway"}
            </button>
            <button
              type="button"
              onClick={() => {
                setDuplicates([]);
                setOpen(false);
              }}
              className="text-sm text-gray-700 hover:text-gray-900 px-2 cursor-pointer"
            >
              Don&apos;t save
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSave}
            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold px-5 py-2 rounded-lg cursor-pointer"
          >
            {saving ? "Saving..." : "Save to CRM"}
          </button>
        </div>
      )}
    </form>
  );
}
