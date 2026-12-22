import { createHash } from "node:crypto";
import prisma from "@/app/lib/prisma";
import { Prisma } from "@/app/generated/prisma/client";
import {
  isProposalStatus,
  MAX_NAME_LENGTH,
  PROPOSAL_STATUSES,
  type ProposalStatus,
} from "@/app/lib/proposalStatus";
import {
  normalizeAnalysis,
  normalizeJobQuestions,
  normalizeScreeningAnswers,
} from "@/app/lib/proposalOutput";
import { jobCategoryOf } from "@/app/lib/learning";
import { syncLearningExampleSafely } from "@/app/services/learningService";

/** Bad input from the caller; the route maps this to HTTP 400. */
export class CrmValidationError extends Error {}

const MAX_JOB_TEXT = 20000;
const MAX_TITLE = 300;

function requiredText(value: unknown, field: string, max: number): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) throw new CrmValidationError(`${field} is required`);
  if (text.length > max) throw new CrmValidationError(`${field} is too long (max ${max} characters)`);
  return text;
}

// ---------------------------------------------------------------------------
// Duplicate detection
// ---------------------------------------------------------------------------

/** Same text modulo case and whitespace hashes the same. */
export function jobTextHash(jobText: string): string {
  const normalized = jobText.toLowerCase().replace(/\s+/g, " ").trim();
  return createHash("sha256").update(normalized).digest("hex");
}

/**
 * Stable key for a job link. Upwork job ids look like "~0123abc…" and appear in
 * every URL form (/jobs/~01…, /freelance-jobs/apply/Title_~01…/), so prefer
 * that; otherwise fall back to host + path without query string.
 */
export function jobUrlKey(jobUrl: string): string {
  const upworkId = jobUrl.match(/~0[0-9a-z]{6,}/i);
  if (upworkId) return `upwork:${upworkId[0].toLowerCase()}`;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(jobUrl) ? jobUrl : `https://${jobUrl}`);
  } catch {
    throw new CrmValidationError("Job link is not a valid URL");
  }
  return `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/+$/, "")}`.toLowerCase();
}

const summarySelect = {
  id: true,
  refNumber: true,
  jobTitle: true,
  jobUrl: true,
  profileName: true,
  proposalType: true,
  matchScore: true,
  sentBy: true,
  sentAt: true,
  status: true,
  statusChangedAt: true,
} satisfies Prisma.SentProposalSelect;

export async function findDuplicates(jobText: string, jobUrl?: string | null) {
  const or: Prisma.SentProposalWhereInput[] = [{ jobTextHash: jobTextHash(jobText) }];
  if (jobUrl) or.push({ jobUrlKey: jobUrlKey(jobUrl) });
  return prisma.sentProposal.findMany({
    where: { OR: or },
    select: summarySelect,
    orderBy: { sentAt: "desc" },
    take: 5,
  });
}

// ---------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------

/** Re-validate the verdict summary through the same normalizer the analysis uses. */
function normalizeVerdict(raw: unknown): Prisma.InputJsonValue | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const { criteria, redFlags, facts } = normalizeAnalysis(
    { ...(raw as object), analysis: "-", score: 0, proposal: "" },
  );
  return { criteria, redFlags, facts };
}

export type CreateSentProposalInput = {
  profile: unknown;
  jobText: unknown;
  jobTitle: unknown;
  jobUrl?: unknown;
  analysis: unknown;
  matchScore?: unknown;
  verdict?: unknown;
  proposalType: unknown;
  coverLetter: unknown;
  milestonePlan?: unknown;
  jobQuestions?: unknown;
  screeningAnswers?: unknown;
  sentBy: unknown;
};

export async function createSentProposal(input: CreateSentProposalInput, force = false) {
  const profileName = requiredText(input.profile, "Profile", 200);
  const jobText = requiredText(input.jobText, "Job post text", MAX_JOB_TEXT);
  const jobTitle = requiredText(input.jobTitle, "Job title", MAX_TITLE);
  const analysis = requiredText(input.analysis, "Analysis", 50000);
  const coverLetter = requiredText(input.coverLetter, "Cover letter", 20000);
  const sentBy = requiredText(input.sentBy, "Sent by", MAX_NAME_LENGTH);

  const jobUrlRaw = typeof input.jobUrl === "string" ? input.jobUrl.trim() : "";
  const jobUrl = jobUrlRaw || null;
  const urlKey = jobUrl ? jobUrlKey(jobUrl) : null; // validates the URL

  if (input.proposalType !== "PROJECT" && input.proposalType !== "MILESTONE") {
    throw new CrmValidationError("Proposal type must be PROJECT or MILESTONE");
  }
  const proposalType = input.proposalType;

  const plan = input.milestonePlan as { milestones?: unknown } | null | undefined;
  if (proposalType === "MILESTONE" && !(plan && Array.isArray(plan.milestones) && plan.milestones.length)) {
    throw new CrmValidationError("Milestone proposals need a milestone plan");
  }

  const score = Number(input.matchScore);
  const matchScore = Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : null;

  if (!force) {
    const duplicates = await findDuplicates(jobText, jobUrl);
    if (duplicates.length > 0) return { duplicates, record: null };
  }

  const profile = await prisma.profileDetails.findFirst({
    where: { name: { equals: profileName, mode: "insensitive" } },
    select: { id: true, name: true },
  });

  const record = await prisma.sentProposal.create({
    data: {
      profileId: profile?.id ?? null,
      profileName: profile?.name ?? profileName,
      jobTitle,
      jobUrl,
      jobText,
      jobUrlKey: urlKey,
      jobTextHash: jobTextHash(jobText),
      jobCategory: jobCategoryOf(jobTitle, jobText),
      analysis,
      matchScore,
      verdict: normalizeVerdict(input.verdict),
      proposalType,
      coverLetter,
      milestonePlan:
        proposalType === "MILESTONE" ? (input.milestonePlan as Prisma.InputJsonValue) : undefined,
      jobQuestions: normalizeJobQuestions(input.jobQuestions),
      screeningAnswers: normalizeScreeningAnswers(input.screeningAnswers),
      sentBy,
      history: {
        create: { fromStatus: null, toStatus: "SENT", changedBy: sentBy },
      },
    },
    select: summarySelect,
  });

  return { duplicates: [], record };
}

// ---------------------------------------------------------------------------
// Read
// ---------------------------------------------------------------------------

export type ProposalFilters = {
  status?: string | null;
  profile?: string | null;
  from?: string | null; // ISO timestamp, inclusive
  to?: string | null; // ISO timestamp, exclusive
  q?: string | null;
};

function parseDate(value: string | null | undefined, field: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new CrmValidationError(`Invalid ${field} date`);
  return date;
}

/** Per-status totals only; used by the navigation rail. */
export async function countSentProposals() {
  const grouped = await prisma.sentProposal.groupBy({ by: ["status"], _count: { _all: true } });
  const counts = Object.fromEntries(PROPOSAL_STATUSES.map((s) => [s, 0])) as Record<
    ProposalStatus,
    number
  >;
  for (const g of grouped) counts[g.status] = g._count._all;
  return counts;
}

export async function listSentProposals(filters: ProposalFilters) {
  if (filters.status && !isProposalStatus(filters.status)) {
    throw new CrmValidationError(`Unknown status "${filters.status}"`);
  }
  const from = parseDate(filters.from, "from");
  const to = parseDate(filters.to, "to");

  // "BID-0042", "bid42" or "#42" search by reference number; anything else by title.
  const refMatch = filters.q?.match(/^(?:bid[-\s]?|#)?0*(\d{1,9})$/i);
  const textFilter: Prisma.SentProposalWhereInput | undefined = filters.q
    ? refMatch
      ? {
          OR: [
            { refNumber: Number(refMatch[1]) },
            { jobTitle: { contains: filters.q, mode: "insensitive" } },
          ],
        }
      : { jobTitle: { contains: filters.q, mode: "insensitive" } }
    : undefined;

  // Everything except status, so the status tabs can show counts.
  const base: Prisma.SentProposalWhereInput = {
    ...(filters.profile && { profileName: filters.profile }),
    ...((from || to) && { sentAt: { ...(from && { gte: from }), ...(to && { lt: to }) } }),
    ...textFilter,
  };
  const where: Prisma.SentProposalWhereInput = {
    ...base,
    ...(filters.status && { status: filters.status as ProposalStatus }),
  };

  const [items, grouped] = await Promise.all([
    prisma.sentProposal.findMany({
      where,
      select: summarySelect,
      orderBy: { sentAt: "desc" },
      take: 500,
    }),
    prisma.sentProposal.groupBy({ by: ["status"], where: base, _count: { _all: true } }),
  ]);

  const counts = Object.fromEntries(PROPOSAL_STATUSES.map((s) => [s, 0])) as Record<
    ProposalStatus,
    number
  >;
  for (const g of grouped) counts[g.status] = g._count._all;

  return { items, counts };
}

export async function getSentProposal(id: string) {
  return prisma.sentProposal.findUnique({
    where: { id },
    include: { history: { orderBy: { changedAt: "desc" } } },
  });
}

// ---------------------------------------------------------------------------
// Status updates
// ---------------------------------------------------------------------------

export async function updateProposalStatus(
  id: string,
  input: { status: unknown; changedBy: unknown; note?: unknown },
) {
  if (!isProposalStatus(input.status)) {
    throw new CrmValidationError(`Status must be one of: ${PROPOSAL_STATUSES.join(", ")}`);
  }
  const status = input.status;
  const changedBy = requiredText(input.changedBy, "Your name", MAX_NAME_LENGTH);
  const noteText = typeof input.note === "string" ? input.note.trim() : "";
  if (noteText.length > 1000) throw new CrmValidationError("Note is too long (max 1000 characters)");

  const updated = await prisma.$transaction(async (tx) => {
    const current = await tx.sentProposal.findUnique({ where: { id }, select: { status: true } });
    if (!current) return null;
    if (current.status === status) {
      throw new CrmValidationError(`Proposal is already "${status}"`);
    }
    const changedAt = new Date();
    await tx.proposalStatusChange.create({
      data: {
        proposalId: id,
        fromStatus: current.status,
        toStatus: status,
        changedBy,
        note: noteText || null,
        changedAt,
      },
    });
    return tx.sentProposal.update({
      where: { id },
      data: { status, statusChangedAt: changedAt },
      include: { history: { orderBy: { changedAt: "desc" } } },
    });
  });

  // Learning runs after the commit so a unique-constraint race cannot roll back
  // the status change. A failure here is logged, not surfaced to the user.
  if (updated) {
    try {
      await syncLearningExampleSafely(updated);
    } catch (error) {
      console.error("Learning example sync failed:", error);
    }
  }
  return updated;
}
