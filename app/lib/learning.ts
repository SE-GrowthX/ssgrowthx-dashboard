// Pure rules for the AI learning system. No database or network access here,
// so every rule can be tested in isolation.
import type { ProposalStatus } from "@/app/lib/proposalStatus";

/**
 * Learning weight per outcome. Only these four statuses teach the model; SENT,
 * NOT_HIRED and CLOSED are not positive signals. Higher means a stronger signal.
 */
const LEARNING_WEIGHTS: Partial<Record<ProposalStatus, number>> = {
  VIEWED: 1,
  REPLIED: 2,
  INTERVIEW: 3,
  HIRED: 4,
};

export function learningWeight(status: ProposalStatus): number {
  return LEARNING_WEIGHTS[status] ?? 0;
}

/**
 * Versioned instructions for using learning examples. The base system prompt is
 * never edited; examples and this guidance are added as dynamic context, and a
 * new version is added here (not overwritten) when the guidance changes.
 */
export const ACTIVE_LEARNING_VERSION = "learning-v1";

export const LEARNING_PROMPTS: Record<string, string> = {
  "learning-v1": [
    "# LEARNING FROM PAST WINS",
    "The examples below are cover letters from this same freelancer that earned a positive reply from clients for similar jobs.",
    "Learn the patterns that worked: how the opening connects to the client's problem, how the project is presented, how skills are framed, and how the call to action is phrased.",
    "Do not copy sentences or wording. Write a new letter for the current job, grounded only in the profile and the current job post.",
  ].join("\n"),
};

/** Broad job categories. The first matching rule wins, so order matters. */
const CATEGORY_RULES: [string, RegExp][] = [
  ["AI & machine learning", /\b(ai|llm|gpt|openai|machine learning|chatbot|rag|computer vision)\b/i],
  ["Mobile apps", /\b(ios|android|flutter|react native|mobile app|swift|kotlin)\b/i],
  ["Data & analytics", /\b(data|analytics|power bi|tableau|etl|sql)\b/i],
  ["DevOps & cloud", /\b(devops|aws|azure|gcp|docker|kubernetes|terraform|ci\/cd)\b/i],
  ["Design", /\b(figma|ui\/ux|ux design|logo|branding|graphic design)\b/i],
  ["Writing & content", /\b(copywriting|content writing|blog post|articles?|ghostwriting)\b/i],
  ["Marketing", /\b(marketing|seo|google ads|facebook ads|social media)\b/i],
  ["Web development", /\b(web|website|wordpress|react|next\.?js|node\.?js|javascript|typescript|laravel|shopify)\b/i],
];

export function jobCategoryOf(title: string, text: string): string {
  const haystack = `${title}\n${text}`;
  for (const [name, pattern] of CATEGORY_RULES) {
    if (pattern.test(haystack)) return name;
  }
  return "Other";
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "you", "your", "will", "are", "from", "have",
  "job", "work", "need", "looking", "project", "about", "must", "should", "able", "using",
]);

/** Significant lowercase words, used to measure how similar two jobs are. */
export function keywordSet(text: string): Set<string> {
  const words = text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}+#.]*/gu) ?? [];
  return new Set(words.filter((w) => w.length > 2 && !STOP_WORDS.has(w)));
}

/** Share of the example's keywords that the current job also uses (0–1). */
export function keywordOverlap(current: Set<string>, example: Set<string>): number {
  if (current.size === 0 || example.size === 0) return 0;
  let shared = 0;
  for (const w of example) if (current.has(w)) shared++;
  return shared / Math.min(current.size, example.size);
}
