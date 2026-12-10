"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PageBar } from "@/app/components/AppShell";
import MarkSentPanel, { findJobUrl } from "@/app/components/MarkSentPanel";
import {
  buildSchedules,
  ErrorNote,
  Schedules,
  VerdictPanel,
} from "@/app/components/proposalParts";
import { IconArrowLeft, IconCheck, IconClose, IconMilestones, IconSend } from "@/app/components/icons";
import { MAX_MILESTONES, MIN_MILESTONES, type MilestonePlan } from "@/app/lib/milestonePlan";
import type { Criterion, JobFact, ScreeningAnswer } from "@/app/lib/proposalOutput";

type ApplyMode = "project" | "milestone";
type ProfileOption = { id: string; name: string; title: string; hourlyRate: number };

type Analysis = {
  profile: ProfileOption | null;
  profileName: string;
  jobText: string;
  jobTitle: string;
  analysis: string;
  score: number | null;
  recommended: boolean;
  criteria: Criterion[];
  redFlags: string[];
  facts: JobFact[];
  proposal: string;
  jobQuestions: string[];
  screeningAnswers: ScreeningAnswer[];
};

type MilestoneResult = {
  plan: MilestonePlan;
  proposal: string;
  jobQuestions: string[];
  screeningAnswers: ScreeningAnswer[];
};

const MAX_JOB_LENGTH = 20000;
const PROFILE_KEY = "proposal-bot:last-profile";

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

// ---------------------------------------------------------------------------
// Apply-mode chooser: shown as a popup after a Recommended verdict, and inline
// when the popup was dismissed.
// ---------------------------------------------------------------------------

function ModeOptions({
  onProject,
  onMilestone,
  autoFocus = false,
}: {
  onProject: () => void;
  onMilestone: () => void;
  autoFocus?: boolean;
}) {
  const option =
    "group flex w-full items-start gap-4 rounded-lg border border-rule-strong bg-sheet p-4 text-left transition-colors hover:border-form hover:bg-form-tint";
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <button type="button" autoFocus={autoFocus} onClick={onProject} className={option}>
        <IconSend size={22} className="mt-0.5 shrink-0 text-form" />
        <span>
          <span className="block text-[15px] font-bold text-ink">By project</span>
          <span className="mt-1 block text-sm leading-snug text-ink-2">
            One fixed price. The cover letter is ready now.
          </span>
        </span>
      </button>
      <button type="button" onClick={onMilestone} className={option}>
        <IconMilestones size={22} className="mt-0.5 shrink-0 text-form" />
        <span>
          <span className="block text-[15px] font-bold text-ink">By milestone</span>
          <span className="mt-1 block text-sm leading-snug text-ink-2">
            Split scope and price into milestones; the letter references the plan.
          </span>
        </span>
      </button>
    </div>
  );
}

function ApplyModeDialog({
  startOnCount,
  loading,
  error,
  onClose,
  onProject,
  onGenerate,
}: {
  startOnCount: boolean;
  loading: boolean;
  error: string;
  onClose: () => void;
  onProject: () => void;
  onGenerate: (count: number) => void;
}) {
  const [step, setStep] = useState<"choose" | "count">(startOnCount ? "count" : "choose");
  const [count, setCount] = useState(3);
  const valid = Number.isInteger(count) && count >= MIN_MILESTONES && count <= MAX_MILESTONES;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [loading, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4" onClick={() => !loading && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="apply-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl animate-sheet-in rounded-xl bg-sheet p-6 shadow-lift"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="apply-title" className="text-lg font-bold text-ink">
              {step === "choose" ? "Worth applying. How do you want to bid?" : "How many milestones?"}
            </h2>
            <p className="mt-1 text-sm text-ink-2">
              {step === "choose"
                ? "You can switch later; each format keeps its own letter and answers."
                : "The total price and the scope are split across this many milestones."}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={loading} aria-label="Close" className="btn-quiet -mr-2 -mt-1 p-2">
            <IconClose size={18} />
          </button>
        </div>

        {step === "choose" ? (
          <ModeOptions autoFocus onProject={onProject} onMilestone={() => setStep("count")} />
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (valid && !loading) onGenerate(count);
            }}
          >
            <fieldset disabled={loading} className="flex flex-wrap items-center gap-2">
              <legend className="sr-only">Number of milestones</legend>
              {[1, 2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCount(n)}
                  aria-pressed={count === n}
                  className={`h-12 w-12 rounded-md border font-mono text-lg font-bold tabular transition-colors ${
                    count === n
                      ? "border-form bg-form text-white"
                      : "border-rule-strong bg-sheet text-ink hover:border-form"
                  }`}
                >
                  {n}
                </button>
              ))}
              <label className="ml-2 flex items-center gap-2 text-sm text-ink-2">
                or
                <input
                  type="number"
                  min={MIN_MILESTONES}
                  max={MAX_MILESTONES}
                  value={Number.isNaN(count) ? "" : count}
                  onChange={(e) => setCount(parseInt(e.target.value, 10))}
                  aria-label="Number of milestones"
                  aria-invalid={!valid}
                  className="field w-20 font-mono tabular"
                />
              </label>
            </fieldset>
            {!valid && (
              <p className="mt-2 text-sm text-oxide">Enter a whole number from {MIN_MILESTONES} to {MAX_MILESTONES}.</p>
            )}
            {error && (
              <div className="mt-4">
                <ErrorNote>{error}</ErrorNote>
              </div>
            )}
            <div className="mt-6 flex items-center justify-between gap-3">
              <button type="button" onClick={() => setStep("choose")} disabled={loading} className="btn-quiet">
                <IconArrowLeft size={16} /> Back
              </button>
              <button type="submit" disabled={!valid || loading} className="btn-primary">
                {loading ? "Building the plan…" : `Build ${valid ? count : ""} milestone${count === 1 ? "" : "s"}`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

function ProfilePicker({
  profiles,
  value,
  onChange,
  disabled,
}: {
  profiles: ProfileOption[] | null;
  value: string;
  onChange: (name: string) => void;
  disabled: boolean;
}) {
  if (profiles === null) {
    return <div className="h-40 animate-pulse rounded-lg bg-rule-soft" aria-label="Loading profiles" />;
  }
  if (profiles.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-rule-strong p-5 text-sm text-ink-2">
        No profiles yet. Proposals are written from a profile&apos;s bio and portfolio.{" "}
        <Link href="/profiles" className="font-semibold text-form underline">
          Add a profile
        </Link>
      </div>
    );
  }
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-2">
      <legend className="field-label">Apply as</legend>
      {profiles.map((p) => {
        const on = p.name === value;
        return (
          <label
            key={p.id}
            className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition-colors ${
              on ? "border-form bg-form-tint" : "border-rule bg-sheet hover:border-rule-strong"
            }`}
          >
            <input
              type="radio"
              name="profile"
              value={p.name}
              checked={on}
              onChange={() => onChange(p.name)}
              className="sr-only"
            />
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                on ? "border-form bg-form text-white" : "border-rule-strong"
              }`}
              aria-hidden="true"
            >
              {on && <IconCheck size={12} strokeWidth={3} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold text-ink">{p.name}</span>
              <span className="block truncate text-sm text-ink-2">{p.title}</span>
            </span>
            <span className="font-mono text-sm tabular text-ink-2">${p.hourlyRate}/hr</span>
          </label>
        );
      })}
    </fieldset>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function AnalyzePage() {
  const [profiles, setProfiles] = useState<ProfileOption[] | null>(null);
  const [profileName, setProfileName] = useState("");
  const [jobText, setJobText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Analysis | null>(null);
  const [runId, setRunId] = useState(0);

  const [applyMode, setApplyMode] = useState<ApplyMode | null>(null);
  const [dialog, setDialog] = useState<null | "choose" | "count">(null);
  const [milestoneLoading, setMilestoneLoading] = useState(false);
  const [milestoneError, setMilestoneError] = useState("");
  const [milestone, setMilestone] = useState<MilestoneResult | null>(null);
  const [schedule, setSchedule] = useState("letter");
  const [sentOpen, setSentOpen] = useState(false);
  const sentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((data) => {
        const list: ProfileOption[] = arr<ProfileOption>(data);
        setProfiles(list);
        let last = "";
        try {
          last = localStorage.getItem(PROFILE_KEY) ?? "";
        } catch {}
        setProfileName(list.find((p) => p.name === last)?.name ?? list[0]?.name ?? "");
      })
      .catch(() => setProfiles([]));
  }, []);

  const chooseProfile = (name: string) => {
    setProfileName(name);
    try {
      localStorage.setItem(PROFILE_KEY, name);
    } catch {}
  };

  const reset = () => {
    setResult(null);
    setApplyMode(null);
    setDialog(null);
    setMilestone(null);
    setMilestoneError("");
    setSentOpen(false);
    setSchedule("letter");
  };

  const analyze = async () => {
    if (!profileName || !jobText.trim() || loading) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: profileName, proposal: jobText }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(typeof data.error === "string" ? data.error : "The analysis failed. Try again.");
      }
      reset();
      const recommended = Boolean(data.recommended);
      setResult({
        profile: profiles?.find((p) => p.name === profileName) ?? null,
        profileName,
        jobText,
        jobTitle:
          (typeof data.jobTitle === "string" && data.jobTitle.trim()) ||
          jobText.split("\n").find((l) => l.trim())?.trim().slice(0, 120) ||
          "Untitled job",
        analysis: data.analysis ?? "",
        score: typeof data.score === "number" ? data.score : null,
        recommended,
        criteria: arr(data.criteria),
        redFlags: arr(data.redFlags),
        facts: arr(data.facts),
        proposal: data.proposal ?? "",
        jobQuestions: arr(data.jobQuestions),
        screeningAnswers: arr(data.screeningAnswers),
      });
      setRunId((n) => n + 1);
      // Only recommended jobs get the "By project / By milestone" popup.
      if (recommended) setDialog("choose");
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : "The analysis failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const generateMilestones = async (count: number) => {
    if (!result) return;
    setMilestoneLoading(true);
    setMilestoneError("");
    try {
      const response = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: result.profileName,
          proposal: result.jobText,
          mode: "milestone",
          milestoneCount: count,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(typeof data.error === "string" ? data.error : "Could not build the milestones.");
      }
      setMilestone({
        plan: data.plan,
        proposal: data.proposal,
        jobQuestions: arr(data.jobQuestions),
        screeningAnswers: arr(data.screeningAnswers),
      });
      setApplyMode("milestone");
      setSchedule("milestones");
      setSentOpen(false);
      setDialog(null);
    } catch (e) {
      setMilestoneError(e instanceof Error ? e.message : "Could not build the milestones.");
    } finally {
      setMilestoneLoading(false);
    }
  };

  const chooseProject = () => {
    setApplyMode("project");
    setSchedule("letter");
    setSentOpen(false);
    setDialog(null);
  };

  const openSent = () => {
    setSentOpen(true);
    // Wait a frame so the form exists before scrolling it into view.
    requestAnimationFrame(() => sentRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
  };

  // ----- Input -----
  if (!result) {
    const over = jobText.length > MAX_JOB_LENGTH;
    return (
      <>
        <PageBar title="Analyze a job" />
        <form
          className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-8 lg:grid-cols-[320px_1fr]"
          onSubmit={(e) => {
            e.preventDefault();
            analyze();
          }}
        >
          <div className="flex flex-col gap-4">
            <ProfilePicker profiles={profiles} value={profileName} onChange={chooseProfile} disabled={loading} />
            <p className="text-sm leading-relaxed text-ink-3">
              The job is scored against this profile. A proposal is written only when it scores 70 or more.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <label htmlFor="job" className="field-label">
              Job post
            </label>
            <textarea
              id="job"
              value={jobText}
              onChange={(e) => setJobText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  analyze();
                }
              }}
              disabled={loading}
              required
              aria-invalid={over}
              aria-describedby="job-hint"
              placeholder="Paste the whole Upwork post: description, skills, screening questions, client details and history."
              className="field min-h-[min(56vh,520px)] resize-y px-4 py-3 text-[15px] leading-relaxed"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span id="job-hint" className={`font-mono text-xs tabular ${over ? "text-oxide" : "text-ink-3"}`}>
                {jobText.length.toLocaleString()} / {MAX_JOB_LENGTH.toLocaleString()}
              </span>
              <div className="flex items-center gap-3">
                <span className="hidden text-xs text-ink-3 sm:inline">Ctrl + Enter</span>
                <button
                  type="submit"
                  disabled={loading || !profileName || !jobText.trim() || over}
                  className="btn-primary px-5 py-2.5 text-[15px]"
                >
                  {loading ? "Reading the job…" : "Analyze job"}
                </button>
              </div>
            </div>
            {loading && (
              <p className="text-sm text-ink-2" role="status">
                Scoring the fit and drafting the letter. This usually takes 5 to 15 seconds.
              </p>
            )}
            {error && <ErrorNote>{error}</ErrorNote>}
          </div>
        </form>
      </>
    );
  }

  // ----- Results -----
  const coverLetter = applyMode === "milestone" ? milestone?.proposal ?? "" : applyMode === "project" ? result.proposal : "";
  const jobQuestions = applyMode === "milestone" ? milestone?.jobQuestions ?? [] : result.jobQuestions;
  const screeningAnswers = applyMode === "milestone" ? milestone?.screeningAnswers ?? [] : result.screeningAnswers;
  const plan = applyMode === "milestone" ? milestone?.plan ?? null : null;

  return (
    <>
      <PageBar
        title={result.jobTitle}
        leading={
          <button type="button" onClick={reset} className="btn-quiet -ml-2" aria-label="New job">
            <IconArrowLeft size={18} />
            <span className="hidden sm:inline">New job</span>
          </button>
        }
      >
        <span className="rounded-full border border-rule px-3 py-1 text-sm text-ink-2">
          <b className="font-semibold text-ink">{result.profileName}</b>
          {result.profile && <span className="font-mono tabular"> · ${result.profile.hourlyRate}/hr</span>}
        </span>
        {applyMode && coverLetter && (
          <button type="button" onClick={openSent} className="btn-primary">
            <IconSend size={16} /> Proposal sent
          </button>
        )}
      </PageBar>

      <div className="mx-auto grid max-w-[1320px] gap-6 px-4 py-6 sm:px-8 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-8">
        <aside className="flex flex-col gap-4">
          <section className="panel p-5 sm:p-6" aria-label="Verdict">
            <VerdictPanel
              key={runId}
              score={result.score}
              recommended={result.recommended}
              criteria={result.criteria}
              redFlags={result.redFlags}
              facts={result.facts}
            />
          </section>
          <details className="panel px-5 py-4 text-sm">
            <summary className="cursor-pointer font-semibold text-ink">Full analysis</summary>
            <div className="mt-3 max-h-[60vh] overflow-auto whitespace-pre-wrap leading-relaxed text-ink-2">
              {result.analysis}
            </div>
          </details>
        </aside>

        <div className="flex min-w-0 flex-col gap-5">
          {!result.recommended && (
            <section className="panel p-6 sm:p-8">
              <h2 className="text-xl font-bold text-ink">Not worth the connects</h2>
              <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-ink-2">
                This job scored below 70 for {result.profileName}, so no proposal was written. The breakdown and red
                flags on the left explain why.
              </p>
              <button type="button" onClick={reset} className="btn-primary mt-6">
                Analyze another job
              </button>
            </section>
          )}

          {result.recommended && !applyMode && (
            <section className="panel p-6">
              <h2 className="text-lg font-bold text-ink">Choose how to bid</h2>
              <p className="mb-5 mt-1 text-sm text-ink-2">The letter, milestones and screening answers appear here.</p>
              <ModeOptions onProject={chooseProject} onMilestone={() => setDialog("count")} />
            </section>
          )}

          {applyMode && coverLetter && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[15px] text-ink-2">
                  Bidding <b className="text-ink">{applyMode === "project" ? "by project" : "by milestone"}</b>
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMilestoneError("");
                    setDialog("choose");
                  }}
                  className="btn-quiet text-form"
                >
                  Change format
                </button>
              </div>
              <Schedules
                schedules={buildSchedules({ coverLetter, jobQuestions, milestonePlan: plan, screeningAnswers })}
                active={schedule}
                onChange={setSchedule}
              />
              <MarkSentPanel
                key={`${runId}-${applyMode}`}
                ref={sentRef}
                open={sentOpen}
                onOpenChange={setSentOpen}
                defaultTitle={result.jobTitle}
                defaultUrl={findJobUrl(result.jobText)}
                payload={{
                  profile: result.profileName,
                  jobText: result.jobText,
                  analysis: result.analysis,
                  matchScore: result.score,
                  verdict: { criteria: result.criteria, redFlags: result.redFlags, facts: result.facts },
                  proposalType: applyMode === "milestone" ? "MILESTONE" : "PROJECT",
                  coverLetter,
                  milestonePlan: plan,
                  jobQuestions,
                  screeningAnswers,
                }}
              />
            </>
          )}
        </div>
      </div>

      {dialog && (
        <ApplyModeDialog
          startOnCount={dialog === "count"}
          loading={milestoneLoading}
          error={milestoneError}
          onClose={() => setDialog(null)}
          onProject={chooseProject}
          onGenerate={generateMilestones}
        />
      )}
    </>
  );
}
