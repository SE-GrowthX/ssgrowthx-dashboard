import { test } from "node:test";
import assert from "node:assert/strict";
import {
  type LearnableProposal,
  type LearningData,
  type LearningRow,
  type LearningStore,
  syncLearningRetrying,
  syncLearningWithStore,
} from "@/app/lib/learningSync";
import type { ProposalStatus } from "@/app/lib/proposalStatus";

// In-memory store that enforces the same unique constraints as the database:
// proposalId, (profileId, jobTextHash) and (profileId, jobUrlKey).
class MemoryStore implements LearningStore {
  rows: LearningRow[] = [];
  private seq = 0;
  readonly data = new Map<string, LearningData>();

  private conflicts(d: { proposalId: string; profileId: string; jobTextHash: string; jobUrlKey: string | null }, ignoreId?: string) {
    return this.rows.some(
      (r) =>
        r.id !== ignoreId &&
        (r.proposalId === d.proposalId ||
          (r.profileId === d.profileId && r.jobTextHash === d.jobTextHash) ||
          (d.jobUrlKey !== null && r.profileId === d.profileId && r.jobUrlKey === d.jobUrlKey)),
    );
  }

  async findMatches(q: { proposalId: string; profileId: string; jobUrlKey: string | null; jobTextHash: string }) {
    return this.rows
      .filter(
        (r) =>
          r.proposalId === q.proposalId ||
          (r.profileId === q.profileId && r.jobTextHash === q.jobTextHash) ||
          (q.jobUrlKey !== null && r.profileId === q.profileId && r.jobUrlKey === q.jobUrlKey),
      )
      .map((r) => ({ ...r }));
  }

  async create(d: LearningData) {
    if (this.conflicts(d)) throw Object.assign(new Error("unique"), { code: "P2002" });
    const row: LearningRow = {
      id: `row-${++this.seq}`,
      proposalId: d.proposalId,
      profileId: d.profileId,
      jobUrlKey: d.jobUrlKey,
      jobTextHash: d.jobTextHash,
      weight: d.weight,
      learnedAt: new Date(),
    };
    this.rows.push(row);
    this.data.set(row.id, d);
    return { ...row };
  }

  async update(id: string, d: LearningData & { learnedAt: Date }) {
    if (this.conflicts(d, id)) throw Object.assign(new Error("unique"), { code: "P2002" });
    const row = this.rows.find((r) => r.id === id);
    if (!row) throw new Error("missing row");
    Object.assign(row, {
      proposalId: d.proposalId,
      profileId: d.profileId,
      jobUrlKey: d.jobUrlKey,
      jobTextHash: d.jobTextHash,
      weight: d.weight,
      learnedAt: d.learnedAt,
    });
  }

  async deleteMany(ids: string[]) {
    this.rows = this.rows.filter((r) => !ids.includes(r.id));
  }
}

const JOB_HASH = "hash-job-1";
const OTHER_HASH = "hash-job-2";

function proposal(
  id: string,
  status: ProposalStatus,
  overrides: Partial<LearnableProposal> = {},
): LearnableProposal {
  return {
    id,
    status,
    profileId: "profile-a",
    jobTitle: "Next.js SaaS dashboard",
    jobText: "Build a Next.js dashboard with Node.js and PostgreSQL.",
    jobTextHash: JOB_HASH,
    jobUrlKey: null,
    jobCategory: "Web development",
    coverLetter: "Letter for " + id,
    proposalType: "PROJECT",
    ...overrides,
  };
}

const sync = (store: MemoryStore, p: LearnableProposal) => syncLearningWithStore(store, p);

test("VIEWED creates one learning example with weight 1", async () => {
  const store = new MemoryStore();
  assert.equal(await sync(store, proposal("p1", "VIEWED")), "created");
  assert.equal(store.rows.length, 1);
  assert.equal(store.rows[0].weight, 1);
});

test("VIEWED -> REPLIED -> INTERVIEW -> HIRED raise the same row's weight 1 -> 2 -> 3 -> 4", async () => {
  const store = new MemoryStore();
  await sync(store, proposal("p1", "VIEWED"));
  assert.equal(await sync(store, proposal("p1", "REPLIED")), "updated");
  assert.equal(store.rows[0].weight, 2);
  assert.equal(await sync(store, proposal("p1", "INTERVIEW")), "updated");
  assert.equal(store.rows[0].weight, 3);
  assert.equal(await sync(store, proposal("p1", "HIRED")), "updated");
  assert.equal(store.rows[0].weight, 4);
  assert.equal(store.rows.length, 1);
});

test("HIRED is never downgraded by a later or repeated lower status", async () => {
  const store = new MemoryStore();
  await sync(store, proposal("p1", "HIRED"));
  assert.equal(await sync(store, proposal("p1", "INTERVIEW")), "kept");
  assert.equal(await sync(store, proposal("p1", "VIEWED")), "kept");
  assert.equal(store.rows[0].weight, 4);
  assert.equal(store.data.get(store.rows[0].id)?.status, "HIRED");
});

test("non-positive statuses never create or change learning", async () => {
  const store = new MemoryStore();
  for (const status of ["SENT", "NOT_HIRED", "CLOSED"] as const) {
    assert.equal(await sync(store, proposal("p1", status)), "skipped");
  }
  assert.equal(store.rows.length, 0);
  await sync(store, proposal("p1", "REPLIED"));
  assert.equal(await sync(store, proposal("p1", "NOT_HIRED")), "skipped");
  assert.equal(store.rows[0].weight, 2, "an unsuccessful status keeps the earlier positive outcome");
});

test("a proposal without a profile is skipped", async () => {
  const store = new MemoryStore();
  assert.equal(await sync(store, proposal("p1", "HIRED", { profileId: null })), "skipped");
});

test("duplicate bids for the same profile and job keep one row with the best outcome", async () => {
  const store = new MemoryStore();
  await sync(store, proposal("bidA", "REPLIED"));
  assert.equal(await sync(store, proposal("bidB", "VIEWED")), "kept");
  assert.equal(store.rows.length, 1);
  assert.equal(store.rows[0].proposalId, "bidA");

  assert.equal(await sync(store, proposal("bidB", "HIRED")), "updated");
  assert.equal(store.rows.length, 1);
  assert.equal(store.rows[0].proposalId, "bidB", "the best proposal becomes the primary example");
  assert.equal(store.rows[0].weight, 4);
});

test("the same job under two profiles creates two separate examples", async () => {
  const store = new MemoryStore();
  await sync(store, proposal("bidA", "HIRED", { profileId: "profile-a" }));
  await sync(store, proposal("bidB", "VIEWED", { profileId: "profile-b" }));
  assert.equal(store.rows.length, 2);
  assert.deepEqual(store.rows.map((r) => r.profileId).sort(), ["profile-a", "profile-b"]);
});

test("the Upwork job key identifies a job even when its text hash differs", async () => {
  const store = new MemoryStore();
  await sync(store, proposal("bidA", "VIEWED", { jobUrlKey: "upwork-123" }));
  const reformatted = proposal("bidB", "REPLIED", { jobTextHash: OTHER_HASH, jobUrlKey: "upwork-123" });
  assert.equal(await sync(store, reformatted), "updated");
  assert.equal(store.rows.length, 1);
  assert.equal(store.rows[0].weight, 2);
});

test("existing duplicate rows for one job are merged into the best one", async () => {
  const store = new MemoryStore();
  store.rows = [
    // Same job, found two ways: one row by text hash, one row by Upwork key.
    { id: "old-1", proposalId: "bidA", profileId: "profile-a", jobUrlKey: null, jobTextHash: JOB_HASH, weight: 1, learnedAt: new Date(1) },
    { id: "old-2", proposalId: "bidB", profileId: "profile-a", jobUrlKey: "upwork-9", jobTextHash: OTHER_HASH, weight: 3, learnedAt: new Date(2) },
  ];
  assert.equal(await sync(store, proposal("bidC", "VIEWED", { jobUrlKey: "upwork-9" })), "kept");
  assert.deepEqual(store.rows.map((r) => r.id), ["old-2"]);
});

test("a concurrent conflict is retried and then succeeds", async () => {
  const store = new MemoryStore();
  let calls = 0;
  const flaky = async <T,>(fn: (s: LearningStore) => Promise<T>) => {
    calls++;
    if (calls === 1) throw Object.assign(new Error("conflict"), { code: "P2034" });
    return fn(store);
  };
  assert.equal(await syncLearningRetrying(flaky, proposal("p1", "INTERVIEW")), "created");
  assert.equal(calls, 2);
  assert.equal(store.rows[0].weight, 3);
});

test("a conflict that keeps recurring ends as kept, and other errors are raised", async () => {
  const alwaysConflict = async () => {
    throw Object.assign(new Error("conflict"), { code: "P2002" });
  };
  assert.equal(await syncLearningRetrying(alwaysConflict, proposal("p1", "HIRED")), "kept");

  const broken = async () => {
    throw new Error("database is down");
  };
  await assert.rejects(syncLearningRetrying(broken, proposal("p1", "HIRED")), /database is down/);
});
