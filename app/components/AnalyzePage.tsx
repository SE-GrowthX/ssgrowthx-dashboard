"use client";

import { useEffect, useRef, useState } from "react";
import { PageBar } from "@/app/components/AppShell";
import MarkSentPanel, { findJobUrl } from "@/app/components/MarkSentPanel";
import { buildSchedules, ErrorNote, Schedules, VerdictPanel } from "@/app/components/proposalParts";
import { IconArrowLeft, IconSend } from "@/app/components/icons";
import { ApplyModeDialog } from "@/app/components/ApplyModeDialog";
import { ModeOptions } from "@/app/components/ModeOptions";
import { ProfilePicker, type ProfileOption } from "@/app/components/ProfilePicker";
import type { MilestonePlan } from "@/app/lib/milestonePlan";
import type { Criterion, JobFact, ScreeningAnswer } from "@/app/lib/proposalOutput";

type ApplyMode = "project" | "milestone";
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

export default function AnalyzePage() {
  const [profiles, setProfiles] = useState<ProfileOption[] | null>(null);
  const [profileName, setProfileName] = useState("");
  const [jobText, setJobText] = useState("");
  const [loading, setLoading] = useState(false);
  const submittingRef = useRef(false);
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
  const milestoneAbortRef = useRef<AbortController | null>(null);
  const formatAbortRef = useRef<AbortController | null>(null);
  const [formatAttempt, setFormatAttempt] = useState(0);
  const [formatLoading, setFormatLoading] = useState(false);
  const [formatError, setFormatError] = useState("");
  // The rewritten letter waits here until the user accepts it; the original is untouched.
  const [alternative, setAlternative] = useState<string | null>(null);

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

  // Drops a pending or unaccepted format change; the saved letter is never touched.
  const cancelFormatChange = () => {
    formatAbortRef.current?.abort();
    formatAbortRef.current = null;
    setFormatLoading(false);
    setFormatError("");
    setAlternative(null);
  };

  const reset = () => {
    // Cancel any in-flight milestone request so its late response can't reopen this result.
    milestoneAbortRef.current?.abort();
    milestoneAbortRef.current = null;
    setMilestoneLoading(false);
    cancelFormatChange();
    setFormatAttempt(0);
    setResult(null);
    setApplyMode(null);
    setDialog(null);
    setMilestone(null);
    setMilestoneError("");
    setSentOpen(false);
    setSchedule("letter");
  };

  const analyze = async () => {
    if (!profileName || !jobText.trim() || loading || submittingRef.current) return;
    // Snapshot the job text so clearing the input never changes this request.
    const submittedText = jobText;
    submittingRef.current = true;
    setLoading(true);
    setError("");
    setJobText("");
    try {
      const response = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: profileName, proposal: submittedText }),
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
        jobText: submittedText,
        jobTitle:
          (typeof data.jobTitle === "string" && data.jobTitle.trim()) ||
          submittedText.split("\n").find((l) => l.trim())?.trim().slice(0, 120) ||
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
      // Give the text back so the user can retry without re-pasting.
      setJobText(submittedText);
      setError(e instanceof Error ? e.message : "The analysis failed. Try again.");
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const generateMilestones = async (count: number) => {
    if (!result) return;
    milestoneAbortRef.current?.abort();
    const controller = new AbortController();
    milestoneAbortRef.current = controller;
    setMilestoneLoading(true);
    setMilestoneError("");
    try {
      const response = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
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
      cancelFormatChange();
      setApplyMode("milestone");
      setSchedule("milestones");
      setSentOpen(false);
      setDialog(null);
    } catch (e) {
      // A cancelled request is not an error: the user has already left this result.
      if (controller.signal.aborted) return;
      setMilestoneError(e instanceof Error ? e.message : "Could not build the milestones.");
    } finally {
      if (milestoneAbortRef.current === controller) {
        milestoneAbortRef.current = null;
        setMilestoneLoading(false);
      }
    }
  };

  const chooseProject = () => {
    cancelFormatChange();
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

  // Asks the server for one alternative structure of the current letter. Only
  // the letter is rewritten: the job, profile, score and screening answers stay.
  const changeFormat = async (input: { letter: string; questions: string[]; plan: MilestonePlan | null }) => {
    if (!result || formatLoading || !input.letter) return;
    const controller = new AbortController();
    formatAbortRef.current?.abort();
    formatAbortRef.current = controller;
    const variant = formatAttempt;
    setFormatAttempt(variant + 1);
    setFormatLoading(true);
    setFormatError("");
    setAlternative(null);
    try {
      const response = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          profile: result.profileName,
          proposal: result.jobText,
          mode: "reformat",
          currentLetter: input.letter,
          variant,
          format: applyMode,
          milestoneFacts: input.plan
            ? `${input.plan.milestones.length} milestones, total $${input.plan.totalPrice.toLocaleString("en-US")}, ${input.plan.totalDays} days in total`
            : undefined,
          jobQuestions: input.questions,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(typeof data.error === "string" ? data.error : "Could not change the format. Try again.");
      }
      setAlternative(typeof data.proposal === "string" ? data.proposal : "");
    } catch (e) {
      if (controller.signal.aborted) return;
      setFormatError(e instanceof Error ? e.message : "Could not change the format. Try again.");
    } finally {
      if (formatAbortRef.current === controller) {
        formatAbortRef.current = null;
        setFormatLoading(false);
      }
    }
  };

  const acceptAlternative = () => {
    if (alternative === null) return;
    if (applyMode === "milestone") setMilestone((m) => (m ? { ...m, proposal: alternative } : m));
    else setResult((r) => (r ? { ...r, proposal: alternative } : r));
    setAlternative(null);
  };

  // ----- Input -----
  if (!result) {
    const over = jobText.length > MAX_JOB_LENGTH;
    return (
      <>
        <PageBar title="Analyze a job" />
        <form
          className="mx-auto gap-8 px-4 py-8 sm:px-8 flex"
          onSubmit={(e) => {
            e.preventDefault();
            analyze();
          }}
        >
          <div className="flex gap-4">
            <div >
            <ProfilePicker profiles={profiles} value={profileName} onChange={chooseProfile} disabled={loading} />
            <p className="text-sm leading-relaxed text-ink-3">
              The job is scored against this profile. A proposal is written only when it scores 70 or more.
            </p>
          </div>
          </div>

          <div className="flex-1 flex-col gap-3 ">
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
              className="field min-h-[720px] resize-y px-4 py-3 text-[15px] leading-relaxed"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 ">
              <span id="job-hint" className={`font-mono text-xs tabular ${over ? "text-oxide" : "text-ink-3"}`}>
                {jobText.length.toLocaleString()} / {MAX_JOB_LENGTH.toLocaleString()}
              </span>
              <div className="flex items-center gap-3 mt-4">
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
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button type="button" onClick={reset} className="btn-primary">
                  Analyze another job
                </button>
                <button type="button" onClick={reset} className="btn-secondary">
                  Cancel
                </button>
              </div>
            </section>
          )}

          {result.recommended && !applyMode && (
            <section className="panel p-6">
              <h2 className="text-lg font-bold text-ink">Choose how to bid</h2>
              <p className="mb-5 mt-1 text-sm text-ink-2">The letter, milestones and screening answers appear here.</p>
              <ModeOptions onProject={chooseProject} onMilestone={() => setDialog("count")} />
              <div className="mt-5 flex justify-end">
                <button type="button" onClick={reset} className="btn-secondary">
                  Cancel
                </button>
              </div>
            </section>
          )}

          {applyMode && coverLetter && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[15px] text-ink-2">
                  Bidding <b className="text-ink">{applyMode === "project" ? "by project" : "by milestone"}</b>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMilestoneError("");
                      setDialog("choose");
                    }}
                    className="btn-quiet text-form"
                  >
                    Switch bid type
                  </button>
                  <button
                    type="button"
                    onClick={() => changeFormat({ letter: coverLetter, questions: jobQuestions, plan })}
                    disabled={formatLoading}
                    className="btn-quiet text-form"
                  >
                    {formatLoading ? "Rewriting…" : "Change format"}
                  </button>
                  <button type="button" onClick={reset} className="btn-secondary">
                    Cancel
                  </button>
                </div>
              </div>
              {(formatLoading || formatError || alternative !== null) && (
                <section className="panel p-5 sm:p-6" aria-label="Alternative format">
                  {formatLoading && (
                    <p className="text-sm text-ink-2" role="status">
                      Rewriting the letter in a new structure. The current letter stays until you accept.
                    </p>
                  )}
                  {formatError && <ErrorNote>{formatError}</ErrorNote>}
                  {alternative !== null && (
                    <>
                      <h3 className="text-base font-bold text-ink">Alternative format</h3>
                      <p className="mb-4 mt-1 text-sm text-ink-2">Review it, then choose which letter to keep.</p>
                      <div className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-lg bg-rule-soft p-4 text-[15px] leading-relaxed text-ink">
                        {alternative}
                      </div>
                      <div className="mt-4 flex flex-wrap gap-3">
                        <button type="button" onClick={acceptAlternative} className="btn-primary">
                          Use this format
                        </button>
                        <button type="button" onClick={() => setAlternative(null)} className="btn-secondary">
                          Keep current letter
                        </button>
                      </div>
                    </>
                  )}
                </section>
              )}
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
