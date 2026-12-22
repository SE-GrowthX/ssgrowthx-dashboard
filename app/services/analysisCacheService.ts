import { createHash } from "node:crypto";
import prisma from "@/app/lib/prisma";
import { Prisma } from "@/app/generated/prisma/client";
import type { AnalysisResult } from "@/app/lib/proposalOutput";
import { jobTextHash } from "@/app/services/proposalService";

/**
 * Bump this whenever the analysis prompt or its output schema changes. Reports
 * stored under an older version are then never returned for the new prompt.
 */
export const ANALYSIS_PROMPT_VERSION = "2026-12-22.2";

export type AnalysisKey = {
  jobHash: string;
  profileId: string;
  profileVersion: string;
  promptVersion: string;
};

export type ProfileForVersion = {
  name: string;
  title: string;
  description: string;
  hourlyRate?: number | string | null;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
  portfolios?: { title: string; description: string; url: string }[];
};

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

/** Same job text (ignoring case and whitespace) gives the same hash, whatever its URL. */
export function analysisJobHash(jobText: string): string {
  return jobTextHash(jobText);
}

/**
 * Hash of everything the analysis reads from the profile. Portfolio order is
 * ignored, so reordering items does not count as a change; any edit to skills,
 * experience, rate or portfolio content does.
 */
export function profileVersion(profile: ProfileForVersion): string {
  const portfolios = (profile.portfolios ?? [])
    .map((p) => ({ title: p.title, description: p.description, url: p.url }))
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return sha256(
    JSON.stringify({
      name: profile.name,
      title: profile.title,
      description: profile.description,
      hourlyRate: Number(profile.hourlyRate),
      githubUrl: profile.githubUrl ?? null,
      portfolioUrl: profile.portfolioUrl ?? null,
      portfolios,
    }),
  );
}

function where(key: AnalysisKey) {
  return {
    jobHash_profileId_profileVersion_promptVersion: {
      jobHash: key.jobHash,
      profileId: key.profileId,
      profileVersion: key.profileVersion,
      promptVersion: key.promptVersion,
    },
  };
}

/** The stored report for this exact combination, or null. */
export async function findCachedAnalysis(key: AnalysisKey): Promise<AnalysisResult | null> {
  const row = await prisma.analysisReport.findUnique({ where: where(key), select: { report: true } });
  return row ? (row.report as unknown as AnalysisResult) : null;
}

/**
 * Stores a validated analysis. An existing report for the same key is never
 * replaced (the update branch is empty), so the first valid result is kept and
 * returned on every later request, even if two requests race.
 */
export async function storeAnalysis(key: AnalysisKey, result: AnalysisResult): Promise<AnalysisResult> {
  const data = {
    ...key,
    score: result.score,
    report: result as unknown as Prisma.InputJsonValue,
  };
  try {
    const row = await prisma.analysisReport.upsert({
      where: where(key),
      create: data,
      update: {},
      select: { report: true },
    });
    return row.report as unknown as AnalysisResult;
  } catch (e) {
    // Two requests inserted at the same moment: keep whichever report won.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const existing = await findCachedAnalysis(key);
      if (existing) return existing;
    }
    throw e;
  }
}
