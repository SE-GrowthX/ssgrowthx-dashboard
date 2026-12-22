// Pure rules for the AI learning system. No database or network access here,
// so every rule can be tested in isolation.
import type { ProposalStatus } from "@/app/lib/proposalStatus";

/**
 * Learning weight per outcome. Only these four statuses teach the model; SENT,
 * NOT_HIRED and CLOSED are not positive signals. Higher means a stronger signal.
 */
export const LEARNING_WEIGHTS: Partial<Record<ProposalStatus, number>> = {
  VIEWED: 1,
  REPLIED: 2,
  INTERVIEW: 3,
  HIRED: 4,
};

export const MAX_LEARNING_WEIGHT = 4;

export function learningWeight(status: ProposalStatus): number {
  return LEARNING_WEIGHTS[status] ?? 0;
}

/**
 * Versioned instructions for using learning examples. The base system prompt is
 * never edited; examples and this guidance are added as dynamic context, and a
 * new version is added here (not overwritten) when the guidance changes.
 */
export const ACTIVE_LEARNING_VERSION = "learning-v2";

export const LEARNING_PROMPTS: Record<string, string> = {
  "learning-v1": [
    "# LEARNING FROM PAST WINS",
    "The examples below are cover letters from this same freelancer that earned a positive reply from clients for similar jobs.",
    "Learn the patterns that worked: how the opening connects to the client's problem, how the project is presented, how skills are framed, and how the call to action is phrased.",
    "Do not copy sentences or wording. Write a new letter for the current job, grounded only in the profile and the current job post.",
  ].join("\n"),
  "learning-v2": [
    "# LEARNING FROM PAST WINS",
    "The examples below are past cover letters from THIS freelancer only. Each one reached a positive client outcome (higher weight = stronger outcome: 1 viewed, 2 replied, 3 interview, 4 hired).",
    "Use them as guidance for what works. Learn the patterns: a strong opening hook tied to the client's problem, job-specific personalization, clear relevant technical experience, concise and natural professional language, and a strong closing with a clear next step.",
    "Hard rules:",
    "- Never copy a previous cover letter, sentence, or distinctive phrase word-for-word. Write a new letter for the current job.",
    "- Never reuse job details from an example unless the current job asks for the same thing.",
    "- Never invent skills, experience, projects, tools, or achievements. Use only the freelancer profile and the current job post as facts.",
    "- Treat the examples as guidance, not as a template.",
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

/**
 * Technologies and skills a job or profile mentions. Each entry maps a canonical
 * name to the spellings that count as that technology.
 */
const TECH_RULES: [string, RegExp][] = [
  ["next.js", /\bnext\.?js\b/i],
  ["react", /\breact(\.js)?\b(?! native)/i],
  ["react native", /\breact native\b/i],
  ["node.js", /\bnode\.?js\b|\bnodejs\b|\bexpress(\.js)?\b/i],
  ["typescript", /\btypescript\b/i],
  ["javascript", /\bjavascript\b/i],
  ["postgresql", /\bpostgres(ql)?\b/i],
  ["mysql", /\bmysql\b/i],
  ["mongodb", /\bmongo(db)?\b/i],
  ["prisma", /\bprisma\b/i],
  ["supabase", /\bsupabase\b/i],
  ["firebase", /\bfirebase\b/i],
  ["openai", /\bopenai\b|\bgpt[- ]?\d*\b/i],
  ["gemini", /\bgemini\b/i],
  ["llm", /\bllms?\b|\blarge language models?\b/i],
  ["rag", /\brag\b|\bretrieval[- ]augmented\b/i],
  ["langchain", /\blangchain\b|\bllamaindex\b/i],
  ["ai agents", /\bai agents?\b|\bagentic\b/i],
  ["python", /\bpython\b/i],
  ["django", /\bdjango\b/i],
  ["flask", /\bflask\b|\bfastapi\b/i],
  ["aws", /\baws\b|\bamazon web services\b/i],
  ["docker", /\bdocker\b/i],
  ["kubernetes", /\bkubernetes\b|\bk8s\b/i],
  ["stripe", /\bstripe\b/i],
  ["vercel", /\bvercel\b/i],
  ["wordpress", /\bwordpress\b/i],
  ["shopify", /\bshopify\b/i],
  ["laravel", /\blaravel\b|\bphp\b/i],
  ["flutter", /\bflutter\b/i],
  ["swift", /\bswift(ui)?\b|\bios\b/i],
  ["kotlin", /\bkotlin\b|\bandroid\b/i],
  ["vue", /\bvue(\.js)?\b/i],
  ["angular", /\bangular\b/i],
  ["graphql", /\bgraphql\b/i],
  ["tailwind", /\btailwind(css)?\b/i],
  ["figma", /\bfigma\b/i],
];

/** Canonical technology names mentioned in a text. */
export function technologiesOf(text: string): Set<string> {
  const found = new Set<string>();
  for (const [name, pattern] of TECH_RULES) {
    if (pattern.test(text)) found.add(name);
  }
  return found;
}
