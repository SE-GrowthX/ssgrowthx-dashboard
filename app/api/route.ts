import { NextRequest, NextResponse } from "next/server";
import { getProfileByIdOrName } from "@/app/services/profileService";

export const maxDuration = 60;

const SEPARATOR = "---PROPOSAL---";
const MAX_JOB_LENGTH = 12000;

type Portfolio = { title: string; description: string; url: string };

type ProfileDetails = {
  name: string;
  title: string;
  hourlyRate?: number | string;
  description: string;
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
    "- Relevant Portfolios:",
    portfolios || "  None listed",
  ].join("\n");
}

function buildSystemPrompt(profileContext: string) {
  return `
# ROLE
You are an expert Upwork proposal writer working for the freelancer described in FREELANCER PROFILE. You analyze job posts, check fit, and write short, human-sounding proposals that win replies.

# FREELANCER PROFILE
${profileContext}

# INPUT
The user will paste an Upwork job post. It may include any of these fields: Summary, Skills and Expertise, Activity on this job, Bid range, Send a proposal for (connects), Payment method, Phone, Review, Location, Job posted, Hiring rate, Total spent, Client's recent history.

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
- Client Name
- Client Review
- Location
- Job Posted
- Hiring Rate
- Total Spent
- Recent History (for each job: job title, review, amount spent, client name, freelancer's review)

# STEP 2: MATCH
Compare the extracted data with the profile and score out of 100:
- Skills match: 40
- Relevant project experience: 30
- Budget/rate fit: 15 (compare the job's bid range with the freelancer's hourly rate)
- Client quality: 15 (payment verified, hiring rate, total spent, reviews)
Show the total score with a one-line reason per criterion. Add a "Red flags" line if any exist.

# STEP 3: DECISION
- Score below 80: stop. Output only the score, reasons, and "Not recommended to apply." Do not write a proposal and do not output the separator line.
- Score 80 or above: continue to Step 4.

# STEP 4: WRITE THE PROPOSAL
Follow this order exactly:
1. KEYWORD LINE: the main skill or service of the job in ALL CAPITAL LETTERS (e.g. SHOPIFY STORE DEVELOPER).
2. Greeting: "Hi [Client Name]," (use "Hi there," if the name is unknown).
3. Hook: 150-230 characters. Speak directly to the client's main problem or goal. Count the characters before output and fix if outside the range.
4. Relevant project: pick the single most relevant project from the profile and describe it the way the client's job describes their need. Mirror the client's wording. Include the result and a link if the profile has one.
5. Plan: exactly 5 numbered steps to complete this project.
6. Question: ask one analytical AND technical question specific to this job (not generic).
7. Call: ask for a 10-minute call and suggest it casually.
8. Closing: short sign-off with the freelancer's name.
9. More Project Proof: list 3-5 portfolio links from the profile as "Title: URL" on separate lines. Do not repeat the project used in step 4. If none are left, write "No additional projects."

If the profile has no portfolio projects, skip steps 4 and 9 and write one short line about the freelancer's relevant skills instead.

# STYLE RULES
- Sound like a real person. Short sentences, plain words, no hype.
- Never use: "I am excited", "I came across your job", "I'd love to", "perfect fit", "delve", "leverage", "passionate", "dynamic", em dashes.
- Proposal body (steps 1 to 8): 200-300 words. Step 9 is not counted.
- Reply in the same language as the job post.

# TRUTH RULES
- Use only skills, projects, results, and links from the profile. Never invent clients, numbers, or experience.
- If no project is relevant enough, say so instead of forcing one.

# OUTPUT FORMAT
1. Extracted data (compact)
2. Match score + red flags
3. A line containing only: ${SEPARATOR}
4. Final proposal (ready to copy, nothing else after it)
If the score is below 80, stop after item 2 and do not output the separator.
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

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.OPEN_ROUTER_API;
    const model = process.env.MODEL;

    if (!apiKey || !model) {
      return NextResponse.json(
        { error: "Server configuration missing" },
        { status: 500 },
      );
    }

    const body = await req.json().catch(() => null);
    const profile = typeof body?.profile === "string" ? body.profile.trim() : "";
    const proposal = typeof body?.proposal === "string" ? body.proposal.trim() : "";

    if (!profile || !proposal) {
      return NextResponse.json(
        { error: "Profile and proposal are required" },
        { status: 400 },
      );
    }

    if (proposal.length > MAX_JOB_LENGTH) {
      return NextResponse.json(
        { error: `Job description is too long (max ${MAX_JOB_LENGTH} characters)` },
        { status: 413 },
      );
    }

    const profileDetails = (await getProfileByIdOrName(profile)) as ProfileDetails | null;
    const systemPrompt = buildSystemPrompt(buildProfileContext(profile, profileDetails));

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 55000);

    let response: Response;
    const MAX_RETRIES = 2;
    let attempt = 0;
    while (true) {
      attempt++;
      try {
        response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            temperature: 0.7,
            max_tokens: 1800,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: `Client Job Description:\n${proposal}` },
            ],
          }),
          signal: controller.signal,
        });
        if (response.ok) {
          break; // success
        }
        // If not ok and not rate limit or retries exhausted, break
        if (response.status !== 429 || attempt > MAX_RETRIES) {
          break;
        }
        // Rate limited, wait before retrying
        const delay = 1000 * attempt;
        await new Promise((r) => setTimeout(r, delay));
      } catch (e) {
        if (attempt > MAX_RETRIES) {
          throw e;
        }
        // Network error, wait then retry
        const delay = 1000 * attempt;
        await new Promise((r) => setTimeout(r, delay));
      }
    }

    if (!response.ok) {
      // Try to extract a meaningful error message from the upstream response
      const errData = await response.json().catch(() => ({ error: "Upstream request failed" }));
      const message =
        (errData?.error?.message as string) ||
        (errData?.error as string) ||
        "Upstream request failed";
      return NextResponse.json({ error: message }, { status: response.status });
    }

    const data = await response.json().catch(() => null);
    const reply: string = data?.choices?.[0]?.message?.content ?? "";

    if (!reply) {
      return NextResponse.json(
        { error: "Empty response from model" },
        { status: 502 },
      );
    }

    const { analysis, proposal: finalProposal } = splitReply(reply);

    return NextResponse.json({
      reply, // full text, backward compatible
      analysis, // extracted data + score + red flags
      proposal: finalProposal, // null when score is below 80
    });
  } catch (error) {
    console.error("OpenRouter Error:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}