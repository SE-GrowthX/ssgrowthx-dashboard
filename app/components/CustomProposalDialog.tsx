"use client";

import { useEffect, useState } from "react";
import { PROPOSAL_STATUSES, STATUS_META, type ProposalStatus } from "@/app/lib/proposalStatus";
import { ErrorNote, formatDate, formatRef, useRememberedName } from "./proposalParts";
import { PROPOSALS_CHANGED } from "./AppShell";
import { IconClose, IconSend } from "./icons";

type Duplicate = {
  id: string;
  refNumber: number;
  jobTitle: string;
  profileName: string;
  sentAt: string;
  status: ProposalStatus;
};

/** Today's date in the user's timezone, as yyyy-mm-dd for a date input. */
function localToday(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

const field = "field w-full";
const label = "field-label";

export default function CustomProposalDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: () => void;
}) {
  const [profiles, setProfiles] = useState<string[]>([]);
  const [jobTitle, setJobTitle] = useState("");
  const [jobText, setJobText] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [jobCategory, setJobCategory] = useState("");
  const [profile, setProfile] = useState("");
  const [coverLetter, setCoverLetter] = useState("");
  const [status, setStatus] = useState<ProposalStatus>("SENT");
  const [submittedAt, setSubmittedAt] = useState(localToday);
  const [sentBy, setSentBy] = useRememberedName();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [duplicates, setDuplicates] = useState<Duplicate[]>([]);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((data) => {
        if (!Array.isArray(data)) return;
        const names = data.map((p: { name: string }) => p.name);
        setProfiles(names);
        setProfile((current) => current || names[0] || "");
      })
      .catch(() => setError("Could not load freelancer profiles."));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saving, onClose]);

  const missing = [
    !jobTitle.trim() && "job title",
    !jobText.trim() && "job description",
    !profile && "freelancer profile",
    !coverLetter.trim() && "cover letter",
    !sentBy.trim() && "your name",
    !submittedAt && "submission date",
  ].filter(Boolean) as string[];
  const canSave = missing.length === 0 && !saving;

  const save = async (force: boolean) => {
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/proposals/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobTitle,
          jobText,
          jobUrl,
          jobCategory,
          profile,
          // Sent exactly as entered; the server does not trim or rewrite it.
          coverLetter,
          status,
          submittedAt,
          sentBy,
          force,
        }),
      });
      const data = await res.json();
      if (res.status === 409) {
        setDuplicates(data.duplicates ?? []);
        return;
      }
      if (!res.ok) throw new Error(data.error || "Could not save the proposal. Try again.");
      window.dispatchEvent(new Event(PROPOSALS_CHANGED));
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the proposal. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4" onClick={() => !saving && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="custom-proposal-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-2xl animate-sheet-in flex-col rounded-xl bg-sheet shadow-lift"
      >
        <div className="flex items-start justify-between gap-4 border-b border-rule px-6 py-5">
          <div>
            <h2 id="custom-proposal-title" className="text-lg font-bold text-ink">
              Add custom proposal
            </h2>
            <p className="mt-1 text-sm text-ink-2">
              For a job you applied to outside the app. No AI analysis is run and the cover letter is kept as written.
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Close" className="btn-quiet -mr-2 -mt-1 p-2">
            <IconClose size={18} />
          </button>
        </div>

        <form
          className="flex flex-col gap-5 overflow-y-auto px-6 py-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSave) save(false);
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className={label}>Job title *</span>
              <input className={field} value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} maxLength={300} />
            </label>
            <label className="sm:col-span-2">
              <span className={label}>Job description *</span>
              <textarea
                className={`${field} min-h-[140px] resize-y py-2.5`}
                value={jobText}
                onChange={(e) => setJobText(e.target.value)}
                maxLength={20000}
              />
            </label>
            <label>
              <span className={label}>Job URL (optional)</span>
              <input className={field} value={jobUrl} onChange={(e) => setJobUrl(e.target.value)} placeholder="https://www.upwork.com/…" />
            </label>
            <label>
              <span className={label}>Job category (optional)</span>
              <input
                className={field}
                value={jobCategory}
                onChange={(e) => setJobCategory(e.target.value)}
                placeholder="Detected automatically if empty"
                maxLength={100}
              />
            </label>
            <label>
              <span className={label}>Freelancer profile *</span>
              <select className={field} value={profile} onChange={(e) => setProfile(e.target.value)} disabled={profiles.length === 0}>
                {profiles.length === 0 && <option value="">No profiles yet</option>}
                {profiles.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={label}>Proposal status *</span>
              <select className={field} value={status} onChange={(e) => setStatus(e.target.value as ProposalStatus)}>
                {PROPOSAL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_META[s].label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={label}>Submission date *</span>
              <input
                type="date"
                className={field}
                value={submittedAt}
                max={localToday()}
                onChange={(e) => setSubmittedAt(e.target.value)}
              />
            </label>
            <label>
              <span className={label}>Filed by *</span>
              <input className={field} value={sentBy} onChange={(e) => setSentBy(e.target.value)} maxLength={100} />
            </label>
            <label className="sm:col-span-2">
              <span className={label}>Cover letter / proposal *</span>
              <textarea
                className={`${field} min-h-[220px] resize-y py-2.5 leading-relaxed`}
                value={coverLetter}
                onChange={(e) => setCoverLetter(e.target.value)}
                maxLength={20000}
              />
            </label>
          </div>

          {duplicates.length > 0 && (
            <div className="rounded-lg border border-form/40 bg-form-tint p-4">
              <p className="text-sm font-semibold text-ink">This job is already in the CRM.</p>
              <ul className="mt-2 flex flex-col gap-1 text-sm text-ink-2">
                {duplicates.map((d) => (
                  <li key={d.id}>
                    <span className="font-mono font-bold text-form">{formatRef(d.refNumber)}</span> · {d.jobTitle} ·{" "}
                    {d.profileName} · {formatDate(d.sentAt)} · {STATUS_META[d.status].label}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-3">
                <button type="button" onClick={() => save(true)} disabled={saving} className="btn-secondary">
                  Save anyway
                </button>
              </div>
            </div>
          )}

          {error && <ErrorNote>{error}</ErrorNote>}
          {missing.length > 0 && (
            <p className="text-sm text-ink-3">Still needed: {missing.join(", ")}.</p>
          )}
        </form>

        <div className="flex items-center justify-end gap-3 border-t border-rule px-6 py-4">
          <button type="button" onClick={onClose} disabled={saving} className="btn-quiet">
            Cancel
          </button>
          <button type="button" onClick={() => canSave && save(false)} disabled={!canSave} className="btn-primary">
            <IconSend size={16} /> {saving ? "Saving…" : "Save proposal"}
          </button>
        </div>
      </div>
    </div>
  );
}
