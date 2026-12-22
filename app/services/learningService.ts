import prisma from "@/app/lib/prisma";
import { Prisma } from "@/app/generated/prisma/client";
import type { ProposalStatus } from "@/app/lib/proposalStatus";
import type { ProposalType } from "@/app/lib/proposalStatus";
import {
  ACTIVE_LEARNING_VERSION,
  keywordOverlap,
  keywordSet,
  LEARNING_PROMPTS,
  learningWeight,
} from "@/app/lib/learning";

/** The proposal fields a learning example is built from. */
export type LearnableProposal = {
  id: string;
  status: ProposalStatus;
  profileId: string | null;
  jobTitle: string;
  jobText: string;
  jobTextHash: string;
  jobCategory: string | null;
  coverLetter: string;
  proposalType: ProposalType;
};

export type SyncResult = "created" | "updated" | "kept" | "skipped";

/**
 * Creates or refreshes the learning example for a proposal. Idempotent: calling
 * it again for the same proposal never adds a second record. Per (profile, job)
 * only the highest outcome is kept, so a job cannot teach the model twice.
 *
 * Not called inside the status-change transaction: the unique constraints can
 * reject a concurrent duplicate, which would abort that transaction. Callers run
 * it afterwards and treat a unique violation as "kept".
 */
export async function syncLearningExample(proposal: LearnableProposal): Promise<SyncResult> {
  const weight = learningWeight(proposal.status);
  if (!weight || !proposal.profileId) return "skipped";

  const data = {
    proposalId: proposal.id,
    profileId: proposal.profileId,
    jobTitle: proposal.jobTitle,
    jobText: proposal.jobText,
    jobTextHash: proposal.jobTextHash,
    jobCategory: proposal.jobCategory,
    coverLetter: proposal.coverLetter,
    proposalFormat: proposal.proposalType,
    status: proposal.status,
    weight,
  };

  const found =
    (await prisma.proposalLearningExample.findUnique({ where: { proposalId: proposal.id } })) ??
    (await prisma.proposalLearningExample.findUnique({
      where: { profileId_jobTextHash: { profileId: proposal.profileId, jobTextHash: proposal.jobTextHash } },
    }));

  if (!found) {
    await prisma.proposalLearningExample.create({ data });
    return "created";
  }
  if (weight <= found.weight) return "kept";

  await prisma.proposalLearningExample.update({
    where: { id: found.id },
    data: { ...data, learnedAt: new Date() },
  });
  return "updated";
}

/** Same as syncLearningExample, but a unique-constraint race counts as "kept". */
export async function syncLearningExampleSafely(proposal: LearnableProposal): Promise<SyncResult> {
  try {
    return await syncLearningExample(proposal);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "kept";
    throw e;
  }
}

export type LearningExample = {
  jobTitle: string;
  jobText: string;
  jobCategory: string | null;
  coverLetter: string;
  status: ProposalStatus;
  weight: number;
};

const MAX_EXAMPLES = 3;
const MAX_LETTER_CHARS = 1500;
const CANDIDATES = 40;

/**
 * Examples for one profile, most relevant first. Only this profile's examples
 * are read, and the job being analysed is excluded so its own letter never
 * comes back as an example.
 */
export async function findLearningExamples(
  profileId: string,
  job: { jobTitle: string; jobText: string; jobTextHash: string; jobCategory: string },
  limit = MAX_EXAMPLES,
): Promise<LearningExample[]> {
  const rows = await prisma.proposalLearningExample.findMany({
    where: { profileId, jobTextHash: { not: job.jobTextHash } },
    orderBy: [{ weight: "desc" }, { learnedAt: "desc" }],
    take: CANDIDATES,
    select: {
      jobTitle: true,
      jobText: true,
      jobCategory: true,
      coverLetter: true,
      status: true,
      weight: true,
    },
  });

  const current = keywordSet(`${job.jobTitle} ${job.jobText}`);
  return rows
    .map((row) => ({
      row,
      score:
        keywordOverlap(current, keywordSet(`${row.jobTitle} ${row.jobText}`)) +
        (row.jobCategory === job.jobCategory ? 0.5 : 0) +
        row.weight * 0.2,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ row }) => row);
}

/**
 * Text appended to the user message for a new analysis. Empty when there are no
 * examples, in which case the request is exactly what it was before.
 */
export function formatLearningContext(examples: LearningExample[]): string {
  if (examples.length === 0) return "";
  const blocks = examples.map((e, i) => {
    const letter =
      e.coverLetter.length > MAX_LETTER_CHARS ? `${e.coverLetter.slice(0, MAX_LETTER_CHARS)}…` : e.coverLetter;
    return [
      `Example ${i + 1} (outcome: ${e.status}; category: ${e.jobCategory ?? "unknown"}; job: "${e.jobTitle}")`,
      letter,
    ].join("\n");
  });
  return [
    LEARNING_PROMPTS[ACTIVE_LEARNING_VERSION],
    "",
    "Past successful cover letters from this freelancer:",
    blocks.join("\n\n"),
  ].join("\n");
}
