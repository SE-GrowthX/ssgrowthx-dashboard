import { NextRequest, NextResponse } from "next/server";
import { getProfileByIdOrName } from "@/app/services/profileService";
import { ApiError, GoogleGenAI, type GenerateContentConfig } from "@google/genai";
import {
  MAX_MILESTONE_DAYS,
  MAX_MILESTONES,
  MIN_MILESTONES,
  normalizeMilestonePlan,
} from "@/app/lib/milestonePlan";
import {
  normalizeAnalysis,
  normalizeJobQuestions,
  normalizeScreeningAnswers,
  OutputValidationError,
  RECOMMEND_THRESHOLD,
} from "@/app/lib/proposalOutput";

export const maxDuration = 60;

const MAX_JOB_LENGTH = 20000;

type Portfolio = { title: string; description: string; url: string };

type ProfileDetails = {
  name: string;
  title: string;
  hourlyRate?: number | string;
  description: string;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
  portfolios?: Portfolio[];
};

function buildProfileContext(profileName: string, details: ProfileDetails | null) {
  if (!details) return `Profile Name: ${profileName}`;

  const portfolios = (details.portfolios || [])
    .map((p, i) => `  ${i + 1}. ${p.title}: ${p.description} (Link: ${p.url})`)
    .join("\n");

  return [
    "Freelancer Profile:",
    `- Name: ${details.name}`,
    `- Professional Title: ${details.title}`,
    `- Hourly Rate: $${details.hourlyRate ?? "Not provided"}/hr`,
    `- Description / Background: ${details.description}`,
    `- GitHub: ${details.githubUrl || "Not provided"}`,
    `- Portfolio Website: ${details.portfolioUrl || "Not provided"}`,
    "- Relevant Portfolios:",
    portfolios || "  None listed",
  ].join("\n");
}

const ROLE = `You are an expert Upwork proposal writer working for the freelancer described in FREELANCER PROFILE. You analyze job posts, check fit, and write short, human‑sounding proposals that win replies.`;

// The two kinds of questions a job post can contain. Shared by both flows so
// detection is identical whichever way the freelancer applies.
const QUESTION_RULES = `
# QUESTIONS IN THE JOB POST
A job post can contain two different kinds of questions. Find both, wherever they appear.

A) jobQuestions: questions the client asks INSIDE the job description text, at the top, middle, or bottom. They may end with "?" or be phrased as requests ("Tell me about…", "Please explain how you would…", "Share examples of…", "Mention your experience with…").
   - Copy each one into "jobQuestions" as written. Instructions that are not questions (e.g. "start your proposal with the word X") are not jobQuestions, but still follow them.
   - Answer every one of them INSIDE the cover letter, woven in naturally (in the hook, the relevant project, or the plan). Do not add a Q&A list to the letter.
   - If the client asks you to START the proposal with a specific word or phrase, make it the very first line of the cover letter, above the keyword line. If they ask you to include one, include it.

B) screeningQuestions: questions the freelancer must answer in SEPARATE input fields on the proposal form. In a pasted post they usually come after the Skills and Expertise section, often under a heading like "You will be asked to answer the following questions when submitting a proposal", as a numbered or bulleted list.
   - Copy each question exactly as written, word for word, in its original order. Do not add, merge, or reword anything.
   - Write a separate answer for each: first person, 2–5 sentences, specific to this job, following the STYLE and TRUTH rules. Answer only what is asked; do not paste the cover letter.
   - Questions about rate, budget, or timeline: answer with the same price and timeline used in this proposal.
   - A screening question is never also a jobQuestion. If there are none, return an empty list.
`.trim();

// Shared by the analysis flow ("By Project") and the milestone flow so both
// cover letters follow identical writing rules.
const PROPOSAL_RULES = `
# WRITE THE PROPOSAL
1. KEYWORD LINE: main skill/service in ALL CAPS.
2. Greeting: "Hi [Client Name]," (or "Hi there," if unknown).
3. Hook: 150‑230 characters, directly addressing the client's problem.
4. Relevant project: pick the single most relevant portfolio item and describe it using the client's wording.
5. Plan: exactly 5 numbered steps.
6. Question: one analytical AND technical question specific to the job.
7. Call: ask for a short 10‑minute call.
8. Closing: short sign‑off with freelancer name.
9. More Project Proof: list 3‑5 portfolio links as "Title: URL" on separate lines (skip the project used in step 4). If none left, write "No additional projects."

# STYLE RULES
- Sound like a real person, short sentences, no hype.
- Never use: "I am excited", "I came across your job", "I'd love to", "perfect fit", "leverage", etc.
- Add the link of the most relevant portfolio in diffirent place where you think it works best as a senior proposal writer
- Proposal body (steps 1‑8): 200‑300 words. If you are answering jobQuestions, up to 350 words.
- Reply in the same language as the job post.

# TRUTH RULES
- Use only information from the profile. Never invent experience.
- If no suitable project, say so.
`.trim();

function buildSystemPrompt(profileContext: string) {
  return `
# ROLE
${ROLE}

# FREELANCER PROFILE
${profileContext}

# INPUT
The user will paste an Upwork job post. It may include any of these fields: Summary, Skills and Expertise, Activity on this job, Bid range, Connects required, Payment method verified, Phone verified, Client Name, Client Review, Location, Job Posted, Hiring Rate, Total Spent, Recent History, and screening questions.

# STEP 1: EXTRACT
Separate the data into this structure. Use "Not provided" for missing fields.
- Job Title
- Summary
- Skills and Expertise
- Activity on this job
- Bid range
- Connects required
- Payment method verified (yes/no)
- Phone verified (yes/no)
- Client Name (You will find the client name on the first message in the first review part, not in the To freelancer, if you find many names then select randomly one )
- Client Review
- Location
- Job Posted
- Hiring Rate
- Total Spent
- Recent History (for each job: title, review, amount spent, client name, freelancer's review)

# STEP 2: MATCH
Score out of 100:
- Skills match: 40
- Relevant project experience: 30
- Budget/rate fit: 15 (compare job bid range with freelancer hourly rate)
- Client quality: 15 (payment verified, hiring rate, total spent, reviews)
Show total score with a one‑line reason per criterion. Add a "Red flags" line if any exist.

# STEP 3: DECISION
- Score < ${RECOMMEND_THRESHOLD}: stop. The analysis ends with "Not recommended to apply." Leave "proposal" empty and "screeningAnswers" empty.
- Score ≥ ${RECOMMEND_THRESHOLD}: continue to Step 4.

${QUESTION_RULES}

# STEP 4
${PROPOSAL_RULES}

# OUTPUT
Return only JSON matching the response schema:
- analysis: the Step 1 extraction and Step 2 match score with reasons and red flags, as plain text (use "\\n" for line breaks).
- jobTitle: the Job Title from Step 1; if the post has none, a short 3–8 word title describing the job.
- score: the total match score (0–100).
- criteria: the four Step 2 criteria in order, each { name, score, max, reason } with max 40, 30, 15, 15 and a one-line reason. Their scores add up to "score".
- redFlags: each red flag as one short sentence (empty list if none).
- facts: up to 6 short facts a freelancer checks first, each { label, value }, e.g. Budget "$1,500 fixed", Client rating "4.9 (32 reviews)", Total spent "$60k", Payment "Verified", Location "United States", Proposals "20 to 50". Skip facts the post does not give.
- jobQuestions: list from A (always fill, even when not recommended).
- proposal: the final cover letter, ready to copy (empty when score < ${RECOMMEND_THRESHOLD}).
- screeningAnswers: list from B with an answer for each (empty when score < ${RECOMMEND_THRESHOLD}).
`.trim();
}

function buildMilestoneSystemPrompt(profileContext: string, count: number) {
  return `
# ROLE
${ROLE}

# FREELANCER PROFILE
${profileContext}

# TASK
The user will paste an Upwork job post that has already been analyzed and is recommended. The freelancer will apply as a fixed-price contract split into EXACTLY ${count} milestone${count === 1 ? "" : "s"}. Produce the milestone plan, the cover letter, and the screening answers.

# PRICING
- Work out the total proposed price first (USD, whole dollars):
  - Fixed-price budget or bid range given: stay inside it. Pick a price the scope justifies; do not exceed the client's maximum.
  - Hourly budget or no budget: estimate the hours the scope really needs, multiply by the freelancer's hourly rate, and round to a clean number.
- Split the total across the milestones in proportion to the effort of each milestone's scope.
- Every milestone amount is a whole number of dollars greater than 0, and the amounts MUST add up exactly to totalPrice.
- pricingNote: one short sentence explaining how the total was reached (e.g. "Client range $500–$800; ~18h of work at $35/hr").

# MILESTONES
- Exactly ${count}, in delivery order. Each one is a concrete deliverable from the job's scope that the client can check and approve.
- Keep the first milestone small so the client can start with low risk.
- If the scope is small for ${count} milestones, use sensible phases (e.g. setup, core build, testing & revisions, deployment & handover) rather than inventing new features.
- Fields:
  - name: milestone name, 3–6 words, e.g. "Database Schema & API Setup".
  - title: one sentence (max 140 characters) describing exactly what is delivered, written for the client.
  - shortTitle: 1–3 words, e.g. "Backend Setup".
  - timelineDays: whole calendar days for one freelancer to finish THIS milestone, between 1 and ${MAX_MILESTONE_DAYS}. Be realistic: include review time, no padding.
  - amount: price of this milestone in whole USD.
- Write milestone text in the same language as the job post.

${QUESTION_RULES}
For rate/budget/timeline screening questions, use the milestone plan's total price and total days.

# COVER LETTER (field "proposal")
${PROPOSAL_RULES}

Milestone rule for the cover letter: right after the 5-step plan, add ONE short sentence that references the milestone plan: the number of milestones, the total price, and the total timeline in days (sum of all milestones). Do not list the milestones in the letter; they are sent separately.

# OUTPUT
Return only JSON matching the response schema. Use "\\n" for line breaks inside "proposal".
`.trim();
}

const QUESTION_SCHEMA_PROPS = {
  jobQuestions: {
    type: "array",
    description: "Questions asked inside the job description; answered in the cover letter.",
    items: { type: "string" },
  },
  screeningAnswers: {
    type: "array",
    description: "Screening questions with their own input fields, each with a separate answer.",
    items: {
      type: "object",
      properties: {
        question: { type: "string" },
        answer: { type: "string" },
      },
      required: ["question", "answer"],
    },
  },
} as const;

const ANALYSIS_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    analysis: { type: "string" },
    jobTitle: { type: "string" },
    score: { type: "integer" },
    criteria: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          score: { type: "integer" },
          max: { type: "integer" },
          reason: { type: "string" },
        },
        required: ["name", "score", "max", "reason"],
      },
    },
    redFlags: { type: "array", items: { type: "string" } },
    facts: {
      type: "array",
      items: {
        type: "object",
        properties: { label: { type: "string" }, value: { type: "string" } },
        required: ["label", "value"],
      },
    },
    ...QUESTION_SCHEMA_PROPS,
    proposal: { type: "string" },
  },
  required: [
    "analysis",
    "jobTitle",
    "score",
    "criteria",
    "redFlags",
    "facts",
    "jobQuestions",
    "proposal",
    "screeningAnswers",
  ],
} as const;

const MILESTONE_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    totalPrice: { type: "number", description: "Total proposed price in USD." },
    currency: { type: "string", description: "Always USD." },
    pricingNote: { type: "string" },
    milestones: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          title: { type: "string" },
          shortTitle: { type: "string" },
          timelineDays: { type: "integer" },
          amount: { type: "number" },
        },
        required: ["name", "title", "shortTitle", "timelineDays", "amount"],
      },
    },
    ...QUESTION_SCHEMA_PROPS,
    proposal: { type: "string" },
  },
  required: [
    "totalPrice",
    "currency",
    "pricingNote",
    "milestones",
    "jobQuestions",
    "proposal",
    "screeningAnswers",
  ],
} as const;

class UpstreamError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const MAX_RETRIES = 3;

async function generate(
  ai: GoogleGenAI,
  model: string,
  contents: string,
  config: GenerateContentConfig,
  signal: AbortSignal,
): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: { ...config, abortSignal: signal },
      });
      return response.text ?? "";
    } catch (e) {
      if (signal.aborted) throw new UpstreamError("Model request timed out", 504);
      // Retry only on network errors or transient upstream errors (429 / 5xx).
      const retryable = !(e instanceof ApiError) || e.status === 429 || e.status >= 500;
      if (!retryable || attempt >= MAX_RETRIES) {
        const status = e instanceof ApiError ? e.status : 502;
        const message =
          status === 429 || status === 503
            ? "The AI model is busy right now. Please try again in a minute."
            : e instanceof Error
              ? e.message
              : "Upstream request failed";
        throw new UpstreamError(message, status);
      }
      await new Promise((r) => setTimeout(r, 1_000 * attempt));
    }
  }
}

/**
 * Calls the model for JSON and validates it with `parse`. Retries once if the
 * output is unparseable or breaks a rule (wrong milestone count, missing answer…).
 */
async function generateValidated<T>(
  ai: GoogleGenAI,
  model: string,
  contents: string,
  config: GenerateContentConfig,
  signal: AbortSignal,
  parse: (raw: unknown) => T,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const text = await generate(
      ai,
      model,
      contents,
      { ...config, responseMimeType: "application/json" },
      signal,
    );
    try {
      return parse(JSON.parse(text));
    } catch (e) {
      lastError = e instanceof SyntaxError ? new OutputValidationError("Model returned invalid JSON") : e;
      if (!(lastError instanceof OutputValidationError)) throw lastError;
    }
  }
  throw lastError;
}

function errorResponse(e: unknown) {
  if (e instanceof UpstreamError) {
    return NextResponse.json({ error: e.message }, { status: e.status });
  }
  if (e instanceof OutputValidationError) {
    return NextResponse.json(
      { error: `The model returned an incomplete answer (${e.message}). Please try again.` },
      { status: 502 },
    );
  }
  const message = e instanceof Error ? e.message : "Unexpected error";
  return NextResponse.json({ error: message }, { status: 500 });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  if (!apiKey) {
    return NextResponse.json({ error: "Server configuration missing" }, { status: 500 });
  }

  const body = await req.json().catch(() => null);
  const profile = typeof body?.profile === "string" ? body.profile.trim() : "";
  const proposal = typeof body?.proposal === "string" ? body.proposal.trim() : "";
  const mode = body?.mode === "milestone" ? "milestone" : "analyze";

  if (!profile || !proposal) {
    return NextResponse.json({ error: "Profile and proposal are required" }, { status: 400 });
  }

  if (proposal.length > MAX_JOB_LENGTH) {
    return NextResponse.json(
      { error: `Job description is too long (max ${MAX_JOB_LENGTH} characters)` },
      { status: 413 },
    );
  }

  let milestoneCount = 0;
  if (mode === "milestone") {
    milestoneCount = Number(body?.milestoneCount);
    if (
      !Number.isInteger(milestoneCount) ||
      milestoneCount < MIN_MILESTONES ||
      milestoneCount > MAX_MILESTONES
    ) {
      return NextResponse.json(
        { error: `milestoneCount must be a whole number from ${MIN_MILESTONES} to ${MAX_MILESTONES}` },
        { status: 400 },
      );
    }
  }

  const profileDetails = (await getProfileByIdOrName(profile)) as ProfileDetails | null;
  const profileContext = buildProfileContext(profile, profileDetails);
  const contents = `Client Job Description:\n${proposal}`;

  const ai = new GoogleGenAI({ apiKey });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55_000);

  try {
    if (mode === "milestone") {
      const result = await generateValidated(
        ai,
        model,
        contents,
        {
          systemInstruction: buildMilestoneSystemPrompt(profileContext, milestoneCount),
          temperature: 0.5,
          responseJsonSchema: MILESTONE_RESPONSE_SCHEMA,
        },
        controller.signal,
        (raw) => {
          const { plan, proposal: coverLetter } = normalizeMilestonePlan(raw, milestoneCount);
          const data = raw as Record<string, unknown>;
          return {
            proposal: coverLetter,
            plan,
            jobQuestions: normalizeJobQuestions(data.jobQuestions),
            screeningAnswers: normalizeScreeningAnswers(data.screeningAnswers, proposal),
          };
        },
      );
      return NextResponse.json(result);
    }

    const result = await generateValidated(
      ai,
      model,
      contents,
      {
        systemInstruction: buildSystemPrompt(profileContext),
        temperature: 0.7,
        responseJsonSchema: ANALYSIS_RESPONSE_SCHEMA,
      },
      controller.signal,
      (raw) => normalizeAnalysis(raw, proposal),
    );
    return NextResponse.json(result);
  } catch (e) {
    return errorResponse(e);
  } finally {
    clearTimeout(timeout);
  }
}
