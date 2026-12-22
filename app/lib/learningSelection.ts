// Chooses which past proposals teach the AI for a new job. Pure functions only:
// the database query lives in learningService.ts and feeds candidates in here.
import {
  ACTIVE_LEARNING_VERSION,
  LEARNING_PROMPTS,
  MAX_LEARNING_WEIGHT,
  technologiesOf,
} from "@/app/lib/learning";

/** Ranking weights. Starting point, not a fixed law: check with the tests. */
export const RANKING_WEIGHTS = {
  semantic: 0.4,
  skills: 0.25,
  profile: 0.2,
  outcome: 0.15,
} as const;

/** Examples sent to the model for one generation. */
export const MAX_EXAMPLES = 5;
/** Recent examples per profile considered for ranking. */
export const CANDIDATE_LIMIT = 200;
/**
 * An example must share real meaning with the job: either its text is similar
 * enough or it uses the same technologies. Outcome alone never qualifies it.
 */
export const MIN_SEMANTIC_SIMILARITY = 0.08;

const MAX_LETTER_CHARS = 1200;
const MAX_REQUIREMENT_CHARS = 300;

export type LearningCandidate = {
  profileId: string;
  jobTitle: string;
  jobText: string;
  jobTextHash: string;
  jobUrlKey: string | null;
  jobCategory: string | null;
  coverLetter: string;
  status: string;
  weight: number;
  learnedAt: Date;
};

export type CurrentJob = {
  text: string;
  jobTextHash: string;
  jobUrlKey?: string | null;
  category: string;
};

export type RankedExample = {
  example: LearningCandidate;
  score: number;
  factors: { semantic: number; skills: number; profile: number; outcome: number };
};

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "you", "your", "will", "are", "from", "have",
  "job", "work", "need", "looking", "project", "about", "must", "should", "able", "using",
  "can", "our", "their", "they", "who", "what", "when", "how", "not", "but", "all", "any",
]);

type Counts = Map<string, number>;
type Vector = Map<string, number>;

function termCounts(text: string): Counts {
  const counts: Counts = new Map();
  const words = text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}+#.]*/gu) ?? [];
  for (const w of words) {
    if (w.length <= 2 || STOP_WORDS.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return counts;
}

/** TF-IDF vectors for a pool of texts, so common words count for less. */
function buildVectors(texts: string[]): Vector[] {
  const counts = texts.map(termCounts);
  const n = texts.length;
  const df: Counts = new Map();
  for (const c of counts) for (const t of c.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  return counts.map((c) => {
    const v: Vector = new Map();
    for (const [t, count] of c) {
      const idf = Math.log((n + 1) / ((df.get(t) ?? 0) + 1)) + 1;
      v.set(t, (1 + Math.log(count)) * idf);
    }
    return v;
  });
}

/** Cosine similarity of two vectors, 0–1 for non-negative weights. */
export function cosine(a: Vector, b: Vector): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const v of a.values()) na += v * v;
  for (const v of b.values()) nb += v * v;
  if (na === 0 || nb === 0) return 0;
  for (const [t, v] of a) {
    const w = b.get(t);
    if (w) dot += v * w;
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

/** Jaccard overlap of two sets, 0–1. Empty on both sides counts as no evidence. */
export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let shared = 0;
  for (const x of a) if (b.has(x)) shared++;
  return shared / (a.size + b.size - shared);
}

/** Job title for matching: the first non-empty line, as the app already shows it. */
export function titleLine(text: string): string {
  const line = text.split("\n").find((l) => l.trim()) ?? "";
  return line.trim().slice(0, 120);
}

/** Text used to compare an example with the current job (title counted twice). */
function exampleText(e: LearningCandidate): string {
  return `${e.jobTitle} ${e.jobTitle} ${e.jobText}`;
}

/**
 * Ranks one profile's past proposals for the current job. Candidates from any
 * other profile are dropped, and so is the job itself (its own letter must
 * never come back as an example). Returns most relevant first.
 */
export function rankLearningExamples(input: {
  profileId: string;
  profileText: string;
  job: CurrentJob;
  candidates: LearningCandidate[];
}): RankedExample[] {
  const { profileId, profileText, job } = input;
  const candidates = input.candidates.filter(
    (c) =>
      c.profileId === profileId &&
      c.jobTextHash !== job.jobTextHash &&
      !(job.jobUrlKey && c.jobUrlKey === job.jobUrlKey) &&
      c.weight > 0,
  );
  if (candidates.length === 0) return [];

  const jobText = `${titleLine(job.text)} ${titleLine(job.text)} ${job.text}`;
  const vectors = buildVectors([jobText, profileText, ...candidates.map(exampleText)]);
  const [jobVector, profileVector, ...exampleVectors] = vectors;
  const jobTech = technologiesOf(job.text);

  const ranked: RankedExample[] = [];
  candidates.forEach((example, i) => {
    const semantic = cosine(jobVector, exampleVectors[i]);
    const techOverlap = jaccard(jobTech, technologiesOf(exampleText(example)));
    const categoryMatch = example.jobCategory && example.jobCategory === job.category ? 1 : 0;
    const skills = 0.8 * techOverlap + 0.2 * categoryMatch;
    const profile = cosine(profileVector, exampleVectors[i]);
    const outcome = Math.min(example.weight, MAX_LEARNING_WEIGHT) / MAX_LEARNING_WEIGHT;

    // Unrelated examples are excluded even when they have a strong outcome.
    if (semantic < MIN_SEMANTIC_SIMILARITY && techOverlap === 0) return;

    const score =
      RANKING_WEIGHTS.semantic * semantic +
      RANKING_WEIGHTS.skills * skills +
      RANKING_WEIGHTS.profile * profile +
      RANKING_WEIGHTS.outcome * outcome;
    ranked.push({ example, score, factors: { semantic, skills, profile, outcome } });
  });

  return ranked.sort(
    (a, b) => b.score - a.score || b.example.learnedAt.getTime() - a.example.learnedAt.getTime(),
  );
}

export function selectLearningExamples(
  input: Parameters<typeof rankLearningExamples>[0],
  limit = MAX_EXAMPLES,
): RankedExample[] {
  return rankLearningExamples(input).slice(0, limit);
}

/** The freelancer's own expertise text, used to judge how well an example fits the profile. */
export function profileLearningText(profile: {
  title: string;
  description: string;
  portfolios?: { title: string; description: string }[];
}): string {
  const portfolio = (profile.portfolios ?? []).map((p) => `${p.title} ${p.description}`).join(" ");
  return `${profile.title} ${profile.description} ${portfolio}`;
}

const OUTCOME_LABEL: Record<string, string> = {
  VIEWED: "viewed",
  REPLIED: "replied",
  INTERVIEW: "interview",
  HIRED: "hired",
};

/**
 * Text added to the analysis or milestone request. Empty when nothing is
 * selected, so the request is unchanged.
 */
export function formatLearningContext(selected: RankedExample[]): string {
  if (selected.length === 0) return "";
  const blocks = selected.map(({ example: e }, i) => {
    const letter =
      e.coverLetter.length > MAX_LETTER_CHARS ? `${e.coverLetter.slice(0, MAX_LETTER_CHARS)}…` : e.coverLetter;
    const tech = [...technologiesOf(exampleText(e))];
    const requirements = e.jobText.replace(/\s+/g, " ").trim().slice(0, MAX_REQUIREMENT_CHARS);
    return [
      `Example ${i + 1}`,
      `- Outcome: ${OUTCOME_LABEL[e.status] ?? e.status} (learning weight ${e.weight} of ${MAX_LEARNING_WEIGHT})`,
      `- Previous job title: "${e.jobTitle}"`,
      `- Technologies and skills: ${tech.length ? tech.join(", ") : "none listed"}`,
      `- Job requirements (excerpt): ${requirements}`,
      "- Previous cover letter (style reference only; do not copy):",
      letter,
    ].join("\n");
  });
  return [
    LEARNING_PROMPTS[ACTIVE_LEARNING_VERSION],
    "",
    "Past successful cover letters from this freelancer (most relevant first):",
    blocks.join("\n\n"),
  ].join("\n");
}
