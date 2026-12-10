// Shared output types + validation for model responses (used by API and UI).

export const RECOMMEND_THRESHOLD = 70;
const MAX_QUESTIONS = 20;

/** A screening question from the proposal form, with its own answer field. */
export type ScreeningAnswer = { question: string; answer: string };

/** One scoring criterion from the match step, e.g. Skills match 38/40. */
export type Criterion = { name: string; score: number; max: number; reason: string };
/** A short labelled fact from the job post, e.g. Budget: $1,500 fixed. */
export type JobFact = { label: string; value: string };

export type AnalysisResult = {
  analysis: string;
  jobTitle: string;
  criteria: Criterion[];
  redFlags: string[];
  facts: JobFact[];
  score: number;
  recommended: boolean;
  proposal: string | null;
  /** Questions asked inside the job description; answered in the cover letter. */
  jobQuestions: string[];
  screeningAnswers: ScreeningAnswer[];
};

/** Model output broke a rule we enforce; the caller may retry. */
export class OutputValidationError extends Error {}

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** De-duplicated, non-empty question strings. */
export function normalizeJobQuestions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const q = str(item);
    const key = q.toLowerCase();
    if (q && !seen.has(key)) {
      seen.add(key);
      out.push(q);
    }
  }
  return out.slice(0, MAX_QUESTIONS);
}

const stripListMarker = (s: string) => s.replace(/^(\d+[.)]|[-*•])\s+/, "").trim();
const words = (s: string) =>
  new Set(s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);

/**
 * Screening questions are pasted into matching form fields, so their text must
 * be exactly what the client wrote. The model sometimes rewords or merges
 * them; snap each one back to the line of the job post it best matches.
 */
export function snapToSourceLine(question: string, jobText: string): string {
  const q = words(question);
  if (q.size === 0) return question;
  let best = { score: 0, line: "" };
  for (const rawLine of jobText.split(/\r?\n/)) {
    const line = stripListMarker(rawLine);
    const l = words(line);
    if (l.size === 0) continue;
    let shared = 0;
    for (const w of q) if (l.has(w)) shared++;
    const score = shared / (q.size + l.size - shared); // Jaccard similarity
    if (score > best.score) best = { score, line };
  }
  return best.score >= 0.5 ? best.line : question;
}

/** Every detected screening question must come back with a non-empty answer. */
export function normalizeScreeningAnswers(raw: unknown, jobText?: string): ScreeningAnswer[] {
  if (!Array.isArray(raw)) return [];
  const out: ScreeningAnswer[] = [];
  raw.forEach((item: Record<string, unknown>, i) => {
    // Drop list numbering copied from the post ("1. ", "2) ", "- ").
    let question = stripListMarker(str(item?.question));
    if (question && jobText) question = snapToSourceLine(question, jobText);
    if (!question) return;
    const answer = str(item?.answer);
    if (!answer) {
      throw new OutputValidationError(`Screening question ${i + 1} has no answer`);
    }
    out.push({ question, answer });
  });
  return out.slice(0, MAX_QUESTIONS);
}

// The verdict panel is a summary of the analysis text, so malformed entries
// are dropped rather than failing the whole response.
function normalizeCriteria(raw: unknown): Criterion[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((c: Record<string, unknown>) => ({
      name: str(c?.name),
      score: Math.round(Number(c?.score)),
      max: Math.round(Number(c?.max)),
      reason: str(c?.reason),
    }))
    .filter((c) => c.name && c.max > 0 && Number.isFinite(c.score) && c.score >= 0 && c.score <= c.max)
    .slice(0, 6);
}

function normalizeFacts(raw: unknown): JobFact[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((f: Record<string, unknown>) => ({ label: str(f?.label), value: str(f?.value) }))
    .filter((f) => f.label && f.value && !/^not provided$/i.test(f.value))
    .slice(0, 8);
}

export function normalizeAnalysis(raw: unknown, jobText?: string): AnalysisResult {
  const data = raw as Record<string, unknown> | null;
  if (!data || typeof data !== "object") {
    throw new OutputValidationError("Response is not an object");
  }

  const analysis = str(data.analysis);
  if (!analysis) throw new OutputValidationError("Analysis is missing");

  const score = Math.round(Number(data.score));
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    throw new OutputValidationError("Score must be 0–100");
  }

  // The decision is made here from the score, not left to the model's prose.
  const recommended = score >= RECOMMEND_THRESHOLD;
  const proposal = str(data.proposal);
  if (recommended && !proposal) {
    throw new OutputValidationError("Recommended job is missing the cover letter");
  }

  return {
    analysis,
    jobTitle: str(data.jobTitle).slice(0, 300),
    criteria: normalizeCriteria(data.criteria),
    redFlags: normalizeJobQuestions(data.redFlags).slice(0, 8),
    facts: normalizeFacts(data.facts),
    score,
    recommended,
    proposal: recommended ? proposal : null,
    jobQuestions: normalizeJobQuestions(data.jobQuestions),
    // Answers are only written for jobs worth applying to.
    screeningAnswers: recommended
      ? normalizeScreeningAnswers(data.screeningAnswers, jobText)
      : [],
  };
}
