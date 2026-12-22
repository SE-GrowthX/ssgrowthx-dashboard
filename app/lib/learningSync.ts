// Keeps one learning example per (profile, job) in step with proposal outcomes.
// Pure logic over a small store interface, so it can be tested without a
// database. learningService.ts supplies the Prisma-backed store.
import { learningWeight } from "@/app/lib/learning";
import type { ProposalStatus, ProposalType } from "@/app/lib/proposalStatus";

/** The proposal fields a learning example is built from. */
export type LearnableProposal = {
  id: string;
  status: ProposalStatus;
  profileId: string | null;
  jobTitle: string;
  jobText: string;
  jobTextHash: string;
  jobUrlKey: string | null;
  jobCategory: string | null;
  coverLetter: string;
  proposalType: ProposalType;
};

export type LearningRow = {
  id: string;
  proposalId: string;
  profileId: string;
  jobUrlKey: string | null;
  jobTextHash: string;
  weight: number;
  learnedAt: Date;
};

export type LearningData = {
  proposalId: string;
  profileId: string;
  jobTitle: string;
  jobText: string;
  jobTextHash: string;
  jobUrlKey: string | null;
  jobCategory: string | null;
  coverLetter: string;
  proposalFormat: ProposalType;
  status: ProposalStatus;
  weight: number;
};

/** Storage used by the sync. Each call is expected to run inside one transaction. */
export interface LearningStore {
  /** Rows for this profile that match the proposal id, the job URL key, or the job hash. */
  findMatches(query: {
    proposalId: string;
    profileId: string;
    jobUrlKey: string | null;
    jobTextHash: string;
  }): Promise<LearningRow[]>;
  create(data: LearningData): Promise<LearningRow>;
  update(id: string, data: LearningData & { learnedAt: Date }): Promise<void>;
  deleteMany(ids: string[]): Promise<void>;
}

export type SyncResult = "created" | "updated" | "kept" | "skipped";

/**
 * The row that represents a job for a profile: highest weight wins; on a tie the
 * most recently learned row wins, then id for a stable result.
 */
export function pickPrimary(rows: LearningRow[]): LearningRow {
  return [...rows].sort(
    (a, b) =>
      b.weight - a.weight ||
      b.learnedAt.getTime() - a.learnedAt.getTime() ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )[0];
}

/** Whether an incoming outcome should replace the stored one. Never downgrades. */
export function shouldReplace(existingWeight: number, incomingWeight: number): boolean {
  return incomingWeight > existingWeight;
}

/**
 * Applies one proposal's current status to learning. Idempotent: the same
 * status twice gives "kept". Duplicate rows for the same profile and job are
 * merged into the primary row, which keeps the best outcome and its proposal.
 */
export async function syncLearningWithStore(
  store: LearningStore,
  proposal: LearnableProposal,
): Promise<SyncResult> {
  const weight = learningWeight(proposal.status);
  if (!weight || !proposal.profileId) return "skipped";

  const matches = await store.findMatches({
    proposalId: proposal.id,
    profileId: proposal.profileId,
    jobUrlKey: proposal.jobUrlKey,
    jobTextHash: proposal.jobTextHash,
  });

  if (matches.length === 0) {
    await store.create(buildData(proposal, weight, proposal.jobUrlKey));
    return "created";
  }

  const primary = pickPrimary(matches);
  const extras = matches.filter((m) => m.id !== primary.id).map((m) => m.id);
  // Duplicates are removed before any write, so the unique constraints hold.
  if (extras.length > 0) await store.deleteMany(extras);

  if (!shouldReplace(primary.weight, weight)) return "kept";

  await store.update(
    primary.id,
    { ...buildData(proposal, weight, proposal.jobUrlKey ?? primary.jobUrlKey), learnedAt: new Date() },
  );
  return "updated";
}

function buildData(
  proposal: LearnableProposal,
  weight: number,
  jobUrlKey: string | null,
): LearningData {
  return {
    proposalId: proposal.id,
    profileId: proposal.profileId as string,
    jobTitle: proposal.jobTitle,
    jobText: proposal.jobText,
    jobTextHash: proposal.jobTextHash,
    jobUrlKey,
    jobCategory: proposal.jobCategory,
    coverLetter: proposal.coverLetter,
    proposalFormat: proposal.proposalType,
    status: proposal.status,
    weight,
  };
}

const MAX_ATTEMPTS = 3;

/** Prisma reports a unique violation as P2002 and a serialization conflict as P2034. */
export function isRetryableConflict(error: unknown): boolean {
  const code = (error as { code?: unknown })?.code;
  return code === "P2002" || code === "P2034";
}

/**
 * Runs the sync in a transaction, retrying a concurrent conflict. After the last
 * attempt a conflict counts as "kept": the other writer already holds an outcome.
 */
export async function syncLearningRetrying(
  runInTransaction: <T>(fn: (store: LearningStore) => Promise<T>) => Promise<T>,
  proposal: LearnableProposal,
): Promise<SyncResult> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await runInTransaction((store) => syncLearningWithStore(store, proposal));
    } catch (error) {
      if (!isRetryableConflict(error)) throw error;
      if (attempt >= MAX_ATTEMPTS) return "kept";
    }
  }
}
