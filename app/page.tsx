"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MAX_MILESTONES, MIN_MILESTONES, type MilestonePlan } from "@/app/lib/milestonePlan";
import type { ScreeningAnswer } from "@/app/lib/proposalOutput";
import {
  CopyButton,
  escapeHtml,
  JobQuestionsNote,
  MilestonePlanSection,
  ScreeningSection,
} from "@/app/components/proposalParts";
import MarkSentPanel, { findJobUrl } from "@/app/components/MarkSentPanel";

type ApplyMode = "project" | "milestone";


function ApplyModeModal({
  onClose,
  onChooseProject,
  onGenerateMilestones,
  loading,
  error,
}: {
  onClose: () => void;
  onChooseProject: () => void;
  onGenerateMilestones: (count: number) => void;
  loading: boolean;
  error: string;
}) {
  const [step, setStep] = useState<"choose" | "count">("choose");
  const [count, setCount] = useState(3);
  const validCount =
    Number.isInteger(count) && count >= MIN_MILESTONES && count <= MAX_MILESTONES;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [loading, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apply-mode-title"
    >
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-1">
          <h3 id="apply-mode-title" className="text-lg font-bold text-gray-900">
            {step === "choose" ? "This job is recommended" : "How many milestones?"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close"
            className="text-gray-400 hover:text-gray-600 text-2xl leading-none cursor-pointer disabled:opacity-40"
          >
            &times;
          </button>
        </div>

        {step === "choose" ? (
          <>
            <p className="text-sm text-gray-600 mb-5">
              How do you want to apply?
            </p>
            <div className="grid gap-3">
              <button
                type="button"
                onClick={onChooseProject}
                className="text-left border border-gray-300 hover:border-blue-500 hover:bg-blue-50 rounded-lg p-4 transition-colors cursor-pointer"
              >
                <div className="font-semibold text-gray-900">By Project</div>
                <div className="text-sm text-gray-600">
                  One fixed price. Shows the cover letter right away.
                </div>
              </button>
              <button
                type="button"
                onClick={() => setStep("count")}
                className="text-left border border-gray-300 hover:border-blue-500 hover:bg-blue-50 rounded-lg p-4 transition-colors cursor-pointer"
              >
                <div className="font-semibold text-gray-900">By Milestone</div>
                <div className="text-sm text-gray-600">
                  Split the work and price into milestones, with a cover letter
                  that references the plan.
                </div>
              </button>
            </div>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (validCount && !loading) onGenerateMilestones(count);
            }}
          >
            <p className="text-sm text-gray-600 mb-4">
              The total price and scope will be split across this many
              milestones.
            </p>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              {[1, 2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={loading}
                  onClick={() => setCount(n)}
                  aria-pressed={count === n}
                  className={`w-11 h-11 rounded-lg border text-sm font-semibold transition-colors cursor-pointer ${
                    count === n
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "bg-white border-gray-300 text-gray-800 hover:border-blue-500"
                  }`}
                >
                  {n}
                </button>
              ))}
              <label className="flex items-center gap-2 text-sm text-gray-600 ml-1">
                or
                <input
                  type="number"
                  min={MIN_MILESTONES}
                  max={MAX_MILESTONES}
                  step={1}
                  disabled={loading}
                  value={Number.isNaN(count) ? "" : count}
                  onChange={(e) => setCount(parseInt(e.target.value, 10))}
                  aria-label="Number of milestones"
                  className="w-20 border border-gray-300 rounded-lg px-3 py-2 text-black"
                />
              </label>
            </div>
            {!validCount && (
              <p className="text-xs text-red-600 mb-3">
                Enter a whole number from {MIN_MILESTONES} to {MAX_MILESTONES}.
              </p>
            )}
            {error && (
              <div className="mb-3 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
                {error}
              </div>
            )}
            <div className="flex items-center justify-between gap-3 pt-3">
              <button
                type="button"
                onClick={() => setStep("choose")}
                disabled={loading}
                className="text-sm text-gray-600 hover:text-gray-900 cursor-pointer disabled:opacity-40"
              >
                ← Back
              </button>
              <button
                type="submit"
                disabled={!validCount || loading}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-sm font-semibold px-5 py-2 rounded-lg transition-colors cursor-pointer"
              >
                {loading ? "Building milestones..." : "Generate milestones"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState("");
  const [modal, setmodal] = useState(false);
  const [profiles, setProfiles] = useState<any[]>([]);
  // State for split analysis & proposal
  const [analysis, setAnalysis] = useState("");
  const [proposal, setProposal] = useState("");
  // State for highlighted analysis HTML
  const [analysisHtml, setAnalysisHtml] = useState("");

  // Apply-mode flow (only used when the job is recommended)
  const [recommended, setRecommended] = useState(false);
  const [lastRequest, setLastRequest] = useState<{ profile: string; proposal: string } | null>(null);
  const [applyMode, setApplyMode] = useState<ApplyMode | null>(null);
  const [modeModalOpen, setModeModalOpen] = useState(false);
  const [milestoneLoading, setMilestoneLoading] = useState(false);
  const [milestoneError, setMilestoneError] = useState("");
  const [milestonePlan, setMilestonePlan] = useState<MilestonePlan | null>(null);
  const [milestoneProposal, setMilestoneProposal] = useState("");

  // Questions found in the job post. Each flow returns its own answers, since
  // e.g. "what's your timeline?" depends on the chosen format.
  const [jobQuestions, setJobQuestions] = useState<string[]>([]);
  const [screeningAnswers, setScreeningAnswers] = useState<ScreeningAnswer[]>([]);
  const [milestoneJobQuestions, setMilestoneJobQuestions] = useState<string[]>([]);
  const [milestoneScreening, setMilestoneScreening] = useState<ScreeningAnswer[]>([]);

  // For "Proposal Sent" → CRM
  const [matchScore, setMatchScore] = useState<number | null>(null);
  const [jobTitle, setJobTitle] = useState("");
  const [runId, setRunId] = useState(0); // resets the Proposal Sent panel per analysis

  useEffect(() => {
    fetch("/api/profile")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setProfiles(data);
      })
      .catch((err) => console.error("Failed to load profiles:", err));
  }, []);

  const resetApplyFlow = () => {
    setRecommended(false);
    setApplyMode(null);
    setModeModalOpen(false);
    setMilestoneLoading(false);
    setMilestoneError("");
    setMilestonePlan(null);
    setMilestoneProposal("");
    setMilestoneJobQuestions([]);
    setMilestoneScreening([]);
  };

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const profile = String(formData.get("profile") ?? "");
    const proposalInput = String(formData.get("proposal") ?? "");

    try {
      setLoading(true);
      setReply("");
      setAnalysis("");
      setProposal("");
      setAnalysisHtml("");
      setJobQuestions([]);
      setScreeningAnswers([]);
      resetApplyFlow();

      const response = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, proposal: proposalInput }),
      });

      const data = await response.json();

      if (response.ok) {
        const rawAnalysis = (data.analysis ?? "").trim();
        const rawProposal = (data.proposal ?? "").trim();
        // Highlight key sections in analysis
        // Escape first: the analysis echoes the pasted job post, which could contain HTML.
        const highlighted = escapeHtml(rawAnalysis)
          .replace(/Match Score/gi, '<strong style="color:#d9534f">Match Score</strong>')
          .replace(/Skills match/gi, '<strong style="color:#d9534f">Skills match</strong>')
          .replace(/Relevant project experience/gi, '<strong style="color:#d9534f">Relevant project experience</strong>')
          .replace(/Budget\/rate fit/gi, '<strong style="color:#d9534f">Budget/rate fit</strong>')
          .replace(/Client quality/gi, '<strong style="color:#d9534f">Client quality</strong>')
          .replace(/Red flags/gi, '<strong style="color:#d9534f">Red flags</strong>');
        setAnalysis(rawAnalysis);
        setAnalysisHtml(highlighted);
        setProposal(rawProposal);
        setJobQuestions(Array.isArray(data.jobQuestions) ? data.jobQuestions : []);
        setScreeningAnswers(Array.isArray(data.screeningAnswers) ? data.screeningAnswers : []);
        setLastRequest({ profile, proposal: proposalInput });
        setMatchScore(typeof data.score === "number" ? data.score : null);
        setJobTitle(
          (typeof data.jobTitle === "string" && data.jobTitle.trim()) ||
            proposalInput.split("\n").find((l) => l.trim())?.trim().slice(0, 120) ||
            "",
        );
        setRunId((n) => n + 1);
        const isRecommended = Boolean(data.recommended ?? rawProposal);
        setRecommended(isRecommended);
        // Only recommended jobs get the "By Project / By Milestone" popup.
        setModeModalOpen(isRecommended);
        setmodal(true);
      } else {
        const errMsg =
          typeof data.error === "string"
            ? data.error
            : data.error?.message || JSON.stringify(data.error) || "API request failed";
        throw new Error(errMsg);
      }
    } catch (error: any) {
      console.error(error);
      setReply(error.message || "Something went wrong!");
      setmodal(true);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateMilestones = async (count: number) => {
    if (!lastRequest) return;
    setMilestoneLoading(true);
    setMilestoneError("");
    try {
      const response = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...lastRequest, mode: "milestone", milestoneCount: count }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(typeof data.error === "string" ? data.error : "Failed to build milestones");
      }
      setMilestonePlan(data.plan);
      setMilestoneProposal(data.proposal);
      setMilestoneJobQuestions(Array.isArray(data.jobQuestions) ? data.jobQuestions : []);
      setMilestoneScreening(Array.isArray(data.screeningAnswers) ? data.screeningAnswers : []);
      setApplyMode("milestone");
      setModeModalOpen(false);
    } catch (error) {
      setMilestoneError(error instanceof Error ? error.message : "Failed to build milestones");
    } finally {
      setMilestoneLoading(false);
    }
  };

  const coverLetter = applyMode === "milestone" ? milestoneProposal : applyMode === "project" ? proposal : "";
  const shownJobQuestions = applyMode === "milestone" ? milestoneJobQuestions : jobQuestions;
  const shownScreening = applyMode === "milestone" ? milestoneScreening : screeningAnswers;

  return (
    <>
      {!modal ? (
        <div className="w-screen min-h-screen flex flex-col items-center justify-center bg-zinc-50 font-sans dark:bg-white pb-8 px-8">
          <Image
            loading="eager"
            src="/SEGX-logo.png"
            alt="Proposal Analysis and Proposal Writing Agent"
            width={500}
            height={200}
            className="w-[300px] h-auto"
          />
          <div className="w-full max-w-4xl flex flex-col sm:flex-row items-center justify-between gap-4 py-8">
            <h1 className="text-2xl md:text-3xl font-bold text-blue-900">
              Proposal Analysis & Writing Agent
            </h1>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/crm"
                className="bg-white hover:bg-gray-100 text-blue-900 border border-gray-300 font-medium px-4 py-2 rounded-lg text-sm transition-colors shadow-xs"
              >
                Sent Proposals (CRM)
              </Link>
              <Link
                href="/profiles"
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2 rounded-lg text-sm transition-colors shadow-xs"
              >
                Manage Profiles & Portfolios →
              </Link>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            method="POST"
            className="w-full max-w-4xl border border-gray-300 rounded p-6 bg-white shadow-md"
          >
            <label htmlFor="profile" className="block text-black font-bold mb-2">
              Select Profile:
            </label>
            <select
              id="profile"
              name="profile"
              className="w-full border border-gray-300 rounded px-3 py-2 mb-4 text-black bg-white"
            >
              {profiles.length > 0 ? (
                profiles.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name} - {p.title} (${p.hourlyRate}/hr)
                  </option>
                ))
              ) : (
                <>
                  <option value="Md Shale Newaj">Md Shale Newaj</option>
                  <option value="Rakibul Islam">Rakibul Islam</option>
                  <option value="Irfanul Alam">Irfanul Alam</option>
                </>
              )}
            </select>

            <label htmlFor="proposal" className="block text-black font-bold mb-2">
              Job Description or Proposal:
            </label>
            <textarea
              id="proposal"
              name="proposal"
              rows={12}
              required
              placeholder="Paste Client Job Description or your drafted proposal here..."
              className="w-full border border-gray-300 rounded px-3 py-2 mb-4 text-black"
            ></textarea>

            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-bold py-2.5 px-6 rounded-lg transition-colors cursor-pointer"
            >
              {loading ? "Analyzing..." : "Analyze the Job"}
            </button>
          </form>
        </div>
      ) : (
        <div className="w-screen min-h-screen flex flex-col items-center justify-center bg-zinc-50 font-sans dark:bg-white p-8">
          <div className="w-full max-w-3xl bg-white border border-gray-300 rounded-xl p-8 shadow-lg">
            <div className="flex items-center justify-between pb-4 border-b border-gray-200 mb-6">
              <div className="flex items-center gap-3">
                <h2 className="text-2xl font-bold text-blue-900">
                  Proposal Analysis Results
                </h2>
                {!reply && analysis && (
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                      recommended
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-red-50 text-red-700 border-red-200"
                    }`}
                  >
                    {recommended ? "Recommended" : "Not recommended"}
                  </span>
                )}
              </div>
              <button
                onClick={() => {
                  resetApplyFlow();
                  setmodal(false);
                }}
                className="bg-gray-100 hover:bg-gray-200 text-gray-800 text-sm font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
              >
                ← Analyze Another
              </button>
            </div>

            {reply && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
                {reply}
              </div>
            )}

            {/* Analysis Section */}
            {!reply && (
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-6 overflow-auto max-h-[40vh] text-black mb-4">
                {analysisHtml ? (
                  <div className="whitespace-pre-wrap font-sans text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: analysisHtml }} />
                ) : (
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                    {(analysis || "(no analysis)")}
                  </pre>
                )}
              </div>
            )}

            {/* Recommended but no format chosen yet (popup was dismissed) */}
            {recommended && !applyMode && !modeModalOpen && (
              <div className="flex items-center justify-between gap-3 bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-blue-900">
                  Choose how to apply to see the cover letter.
                </p>
                <button
                  type="button"
                  onClick={() => setModeModalOpen(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-lg cursor-pointer"
                >
                  Choose format
                </button>
              </div>
            )}

            {applyMode && (
              <div className="flex items-center justify-between gap-3 mb-3">
                <h3 className="text-base font-bold text-gray-900">
                  Cover letter ·{" "}
                  <span className="font-semibold text-blue-700">
                    {applyMode === "project" ? "By Project" : "By Milestone"}
                  </span>
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setMilestoneError("");
                    setModeModalOpen(true);
                  }}
                  className="text-sm text-blue-700 hover:text-blue-900 font-semibold cursor-pointer"
                >
                  Change format
                </button>
              </div>
            )}

            {/* Proposal Copy Section */}
            {coverLetter && (
              <div className="relative mb-6">
                <CopyButton text={coverLetter} className="absolute top-2 right-6" />
                <pre className="whitespace-pre-wrap font-mono text-sm text-black bg-gray-100 border border-gray-300 rounded p-4 overflow-auto max-h-[40vh]">
                  {coverLetter}
                </pre>
              </div>
            )}

            {coverLetter && (
              <>
                <JobQuestionsNote questions={shownJobQuestions} />
                <ScreeningSection answers={shownScreening} />
              </>
            )}

            {/* Milestones */}
            {applyMode === "milestone" && milestonePlan && (
              <MilestonePlanSection plan={milestonePlan} />
            )}

            {applyMode && coverLetter && lastRequest && (
              <MarkSentPanel
                key={`${runId}-${applyMode}`}
                defaultTitle={jobTitle}
                defaultUrl={findJobUrl(lastRequest.proposal)}
                payload={{
                  profile: lastRequest.profile,
                  jobText: lastRequest.proposal,
                  analysis,
                  matchScore,
                  proposalType: applyMode === "milestone" ? "MILESTONE" : "PROJECT",
                  coverLetter,
                  milestonePlan: applyMode === "milestone" ? milestonePlan : null,
                  jobQuestions: shownJobQuestions,
                  screeningAnswers: shownScreening,
                }}
              />
            )}
          </div>

          {modeModalOpen && (
            <ApplyModeModal
              loading={milestoneLoading}
              error={milestoneError}
              onClose={() => setModeModalOpen(false)}
              onChooseProject={() => {
                setApplyMode("project");
                setModeModalOpen(false);
              }}
              onGenerateMilestones={handleGenerateMilestones}
            />
          )}
        </div>
      )}
    </>
  );
}
