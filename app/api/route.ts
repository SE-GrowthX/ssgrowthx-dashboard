import { NextRequest, NextResponse } from "next/server";
import { getProfileByIdOrName } from "@/app/services/profileService";
import { ApiError, GoogleGenAI } from "@google/genai";

export const maxDuration = 60;

const SEPARATOR = "---PROPOSAL---";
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

function buildSystemPrompt(profileContext: string) {
  return `
# ROLE
You are an expert Upwork proposal writer working for the freelancer described in FREELANCER PROFILE. You analyze job posts, check fit, and write short, human‑sounding proposals that win replies.

# FREELANCER PROFILE
${profileContext}

# INPUT
The user will paste an Upwork job post. It may include any of these fields: Summary, Skills and Expertise, Activity on this job, Bid range, Connects required, Payment method verified, Phone verified, Client Name, Client Review, Location, Job Posted, Hiring Rate, Total Spent, Recent History.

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
- Score < 70: stop. Output only the score, reasons, and "Not recommended to apply."
- Score ≥ 70: continue to Step 4.

# STEP 4: WRITE THE PROPOSAL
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
- Proposal body (steps 1‑8): 200‑300 words.
- Reply in the same language as the job post.

# TRUTH RULES
- Use only information from the profile. Never invent experience.
- If no suitable project, say so.

# OUTPUT FORMAT
1. Match score + red flags
2. A line containing only: ${SEPARATOR}
3. Final proposal (ready to copy)
If score < 70, stop after item 2 and do not output the separator.
`.trim();
}

function splitReply(reply: string) {
  const index = reply.indexOf(SEPARATOR);
  if (index === -1) {
    return { analysis: reply.trim(), proposal: null as string | null };
  }
  return {
    analysis: reply.slice(0, index).trim(),
    proposal: reply.slice(index + SEPARATOR.length).trim() || null,
  };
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

  if (!profile || !proposal) {
    return NextResponse.json({ error: "Profile and proposal are required" }, { status: 400 });
  }

  if (proposal.length > MAX_JOB_LENGTH) {
    return NextResponse.json(
      { error: `Job description is too long (max ${MAX_JOB_LENGTH} characters)` },
      { status: 413 },
    );
  }

  const profileDetails = (await getProfileByIdOrName(profile)) as ProfileDetails | null;
  const systemPrompt = buildSystemPrompt(buildProfileContext(profile, profileDetails));

  const ai = new GoogleGenAI({ apiKey });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55_000);
  const MAX_RETRIES = 2;

  let reply = "";
  try {
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: `Client Job Description:\n${proposal}`,
          config: {
            systemInstruction: systemPrompt,
            temperature: 0.7,
            abortSignal: controller.signal,
          },
        });
        reply = response.text ?? "";
        break; // success
      } catch (e) {
        // Retry only on network errors or transient upstream errors (429 / 5xx).
        const retryable = !(e instanceof ApiError) || e.status === 429 || e.status >= 500;
        if (controller.signal.aborted || !retryable || attempt >= MAX_RETRIES) throw e;
        await new Promise((r) => setTimeout(r, 1_000 * attempt));
      }
    }
  } catch (e) {
    if (controller.signal.aborted) {
      return NextResponse.json({ error: "Model request timed out" }, { status: 504 });
    }
    const status = e instanceof ApiError ? e.status : 502;
    const message = e instanceof Error ? e.message : "Upstream request failed";
    return NextResponse.json({ error: message }, { status });
  } finally {
    clearTimeout(timeout);
  }

  if (!reply) {
    return NextResponse.json({ error: "Empty response from model" }, { status: 502 });
  }

  const { analysis, proposal: finalProposal } = splitReply(reply);
  return NextResponse.json({ reply, analysis, proposal: finalProposal });
}
