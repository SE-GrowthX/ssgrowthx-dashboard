import { useEffect, useState } from "react";
import { ErrorNote } from "@/app/components/proposalParts";
import { IconArrowLeft, IconClose } from "@/app/components/icons";
import { MAX_MILESTONES, MIN_MILESTONES } from "@/app/lib/milestonePlan";
import { ModeOptions } from "@/app/components/ModeOptions";

export function ApplyModeDialog({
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
