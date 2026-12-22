import { randomUUID } from "node:crypto";
import prisma from "@/app/lib/prisma";
import { Prisma } from "@/app/generated/prisma/client";
import { jobTextHash, jobUrlKey } from "@/app/services/proposalService";

/** Cookie holding the anonymous per-browser id that owns temporary jobs. */
export const OWNER_COOKIE = "pb_owner";
export const OWNER_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 30,
};

export const TEMP_JOB_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_RELEVANT_INFO_CHARS = 200_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UPWORK_URL = /https?:\/\/(?:www\.)?upwork\.com\/[^\s)"'<>]+/i;

export function isOwnerId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

export function newOwnerId(): string {
  return randomUUID();
}

function jobUrlFrom(jobText: string): { jobUrl: string | null; jobUrlKey: string | null } {
  const jobUrl = jobText.match(UPWORK_URL)?.[0] ?? null;
  if (!jobUrl) return { jobUrl: null, jobUrlKey: null };
  try {
    return { jobUrl, jobUrlKey: jobUrlKey(jobUrl) };
  } catch {
    return { jobUrl, jobUrlKey: null };
  }
}

export type SaveTempJobInput = {
  userId: string;
  profileId: string;
  profileName: string;
  jobTitle: string;
  jobText: string;
  relevantInfo: unknown;
};

/**
 * Stores or refreshes a temporary job. Re-analysing the same job for the same
 * profile updates the existing row and restarts its 24-hour window, so the
 * (userId, profileId, jobTextHash) key never produces a duplicate.
 */
export async function saveTempJob(input: SaveTempJobInput) {
  const relevantJson = JSON.stringify(input.relevantInfo ?? null);
  if (relevantJson.length > MAX_RELEVANT_INFO_CHARS) {
    throw new Error("Relevant job information is too large to keep temporarily");
  }

  const now = new Date();
  await deleteExpiredTempJobs(now);

  const hash = jobTextHash(input.jobText);
  const fields = {
    profileName: input.profileName,
    jobTitle: input.jobTitle,
    ...jobUrlFrom(input.jobText),
    jobText: input.jobText,
    relevantInfo: input.relevantInfo as Prisma.InputJsonValue,
    createdAt: now,
    expiresAt: new Date(now.getTime() + TEMP_JOB_TTL_MS),
  };

  return prisma.tempJob.upsert({
    where: {
      userId_profileId_jobTextHash: {
        userId: input.userId,
        profileId: input.profileId,
        jobTextHash: hash,
      },
    },
    create: { userId: input.userId, profileId: input.profileId, jobTextHash: hash, ...fields },
    update: fields,
    select: { id: true, expiresAt: true },
  });
}

/** Removes every temporary job past its expiry. Used by the cron route and on each save. */
export async function deleteExpiredTempJobs(now: Date = new Date()): Promise<number> {
  const { count } = await prisma.tempJob.deleteMany({ where: { expiresAt: { lte: now } } });
  return count;
}

/**
 * Called once a proposal for this job has been filed as sent. Only the caller's
 * own temporary rows for that job are removed; the permanent CRM record stays.
 */
export async function discardTempJobsForSubmittedJob(userId: string, jobText: string): Promise<number> {
  const { count } = await prisma.tempJob.deleteMany({
    where: { userId, jobTextHash: jobTextHash(jobText) },
  });
  return count;
}
