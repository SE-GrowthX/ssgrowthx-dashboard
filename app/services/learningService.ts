import prisma from "@/app/lib/prisma";
import { Prisma } from "@/app/generated/prisma/client";
import {
  CANDIDATE_LIMIT,
  type CurrentJob,
  type LearningCandidate,
  MAX_EXAMPLES,
  type RankedExample,
  selectLearningExamples,
} from "@/app/lib/learningSelection";
import {
  type LearnableProposal,
  type LearningData,
  type LearningRow,
  type LearningStore,
  type SyncResult,
  syncLearningRetrying,
} from "@/app/lib/learningSync";

export type { LearnableProposal, SyncResult } from "@/app/lib/learningSync";

type Db = Prisma.TransactionClient | typeof prisma;

const rowSelect = {
  id: true,
  proposalId: true,
  profileId: true,
  jobUrlKey: true,
  jobTextHash: true,
  weight: true,
  learnedAt: true,
} as const;

/** Store backed by the ProposalLearningExample table, using the given client. */
function prismaStore(db: Db): LearningStore {
  return {
    async findMatches({ proposalId, profileId, jobUrlKey, jobTextHash }) {
      const or: Prisma.ProposalLearningExampleWhereInput[] = [
        { proposalId },
        { profileId, jobTextHash },
      ];
      if (jobUrlKey) or.push({ profileId, jobUrlKey });
      return db.proposalLearningExample.findMany({ where: { OR: or }, select: rowSelect });
    },
    async create(data: LearningData): Promise<LearningRow> {
      return db.proposalLearningExample.create({ data, select: rowSelect });
    },
    async update(id, data) {
      await db.proposalLearningExample.update({ where: { id }, data });
    },
    async deleteMany(ids) {
      await db.proposalLearningExample.deleteMany({ where: { id: { in: ids } } });
    },
  };
}

/**
 * Creates or refreshes the learning example for a proposal. Idempotent, runs in
 * a serializable transaction, and retries on a concurrent conflict. Only one
 * example exists per (profile, job): the highest outcome and its proposal.
 * No AI call is made here.
 */
export function syncLearningExample(proposal: LearnableProposal): Promise<SyncResult> {
  return syncLearningRetrying(
    (fn) =>
      prisma.$transaction((tx) => fn(prismaStore(tx)), {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }),
    proposal,
  );
}

/** Same as syncLearningExample. Kept for callers that already use this name. */
export const syncLearningExampleSafely = syncLearningExample;

/**
 * The most relevant learning examples for one profile and one job, at most
 * MAX_EXAMPLES. Reads only this profile's rows (most recent first, capped) and
 * ranks them in memory.
 */
export async function findLearningExamples(
  profileId: string,
  job: CurrentJob,
  profileText: string,
): Promise<RankedExample[]> {
  const rows = await prisma.proposalLearningExample.findMany({
    where: { profileId },
    orderBy: { learnedAt: "desc" },
    take: CANDIDATE_LIMIT,
    select: {
      profileId: true,
      jobTitle: true,
      jobText: true,
      jobTextHash: true,
      jobUrlKey: true,
      jobCategory: true,
      coverLetter: true,
      status: true,
      weight: true,
      learnedAt: true,
    },
  });
  const candidates: LearningCandidate[] = rows;
  return selectLearningExamples({ profileId, profileText, job, candidates }, MAX_EXAMPLES);
}
