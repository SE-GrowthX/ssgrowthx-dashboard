import prisma from "@/app/lib/prisma";
import {
  CrmValidationError,
  findDuplicates,
  jobTextHash,
  jobUrlKey,
} from "@/app/services/proposalService";
import { isProposalStatus, MAX_NAME_LENGTH, PROPOSAL_STATUSES } from "@/app/lib/proposalStatus";
import { jobCategoryOf } from "@/app/lib/learning";
import { syncLearningExampleSafely } from "@/app/services/learningService";

const MAX_TITLE = 300;
const MAX_JOB_TEXT = 20000;
const MAX_LETTER = 20000;
const MAX_CATEGORY = 100;
const MAX_FUTURE_SKEW_MS = 24 * 60 * 60 * 1000;

function requiredText(value: unknown, field: string, max: number): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) throw new CrmValidationError(`${field} is required`);
  if (text.length > max) throw new CrmValidationError(`${field} is too long (max ${max} characters)`);
  return text;
}

/**
 * The submission date of a historical proposal. A plain yyyy-mm-dd from a date
 * input is read as noon that day, so the stored day does not shift with timezones.
 */
function parseSubmittedAt(value: unknown): Date {
  if (typeof value !== "string" || !value.trim()) {
    throw new CrmValidationError("Submission date is required");
  }
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value.trim())
    ? new Date(`${value.trim()}T12:00:00`)
    : new Date(value.trim());
  if (Number.isNaN(date.getTime())) throw new CrmValidationError("Submission date is invalid");
  if (date.getTime() > Date.now() + MAX_FUTURE_SKEW_MS) {
    throw new CrmValidationError("Submission date cannot be in the future");
  }
  return date;
}

/**
 * Files a proposal that was written or sent outside the app. No AI analysis is
 * run and the cover letter is stored exactly as entered. Duplicate jobs return
 * the existing records (409) unless `force` is set.
 */
export async function createCustomProposal(input: unknown, force = false) {
  const body = (input ?? {}) as Record<string, unknown>;

  const jobTitle = requiredText(body.jobTitle, "Job title", MAX_TITLE);
  const jobText = requiredText(body.jobText, "Job description", MAX_JOB_TEXT);
  const profileName = requiredText(body.profile, "Freelancer profile", 200);
  const sentBy = requiredText(body.sentBy, "Your name", MAX_NAME_LENGTH);

  const coverLetter = typeof body.coverLetter === "string" ? body.coverLetter : "";
  if (!coverLetter.trim()) throw new CrmValidationError("Cover letter is required");
  if (coverLetter.length > MAX_LETTER) {
    throw new CrmValidationError(`Cover letter is too long (max ${MAX_LETTER} characters)`);
  }

  if (!isProposalStatus(body.status)) {
    throw new CrmValidationError(`Status must be one of: ${PROPOSAL_STATUSES.join(", ")}`);
  }
  const status = body.status;
  const submittedAt = parseSubmittedAt(body.submittedAt);

  const jobUrlRaw = typeof body.jobUrl === "string" ? body.jobUrl.trim() : "";
  const jobUrl = jobUrlRaw || null;
  const urlKey = jobUrl ? jobUrlKey(jobUrl) : null; // validates the link

  const categoryRaw = typeof body.jobCategory === "string" ? body.jobCategory.trim() : "";
  if (categoryRaw.length > MAX_CATEGORY) {
    throw new CrmValidationError(`Job category is too long (max ${MAX_CATEGORY} characters)`);
  }
  const jobCategory = categoryRaw || jobCategoryOf(jobTitle, jobText);

  const profile = await prisma.profileDetails.findFirst({
    where: { name: { equals: profileName, mode: "insensitive" } },
    select: { id: true, name: true },
  });
  if (!profile) throw new CrmValidationError(`Freelancer profile "${profileName}" was not found`);

  if (!force) {
    const duplicates = await findDuplicates(jobText, jobUrl);
    if (duplicates.length > 0) return { duplicates, record: null };
  }

  const record = await prisma.sentProposal.create({
    data: {
      source: "CUSTOM",
      profileId: profile.id,
      profileName: profile.name,
      jobTitle,
      jobUrl,
      jobText,
      jobUrlKey: urlKey,
      jobTextHash: jobTextHash(jobText),
      jobCategory,
      analysis: "Added manually. No AI analysis was run.",
      matchScore: null,
      proposalType: "PROJECT",
      coverLetter, // stored exactly as entered
      sentBy,
      sentAt: submittedAt,
      status,
      statusChangedAt: submittedAt,
      history: {
        create: { fromStatus: null, toStatus: status, changedBy: sentBy, changedAt: submittedAt },
      },
    },
    select: {
      id: true,
      refNumber: true,
      status: true,
      profileId: true,
      jobTitle: true,
      jobText: true,
      jobTextHash: true,
      jobUrlKey: true,
      jobCategory: true,
      coverLetter: true,
      proposalType: true,
    },
  });

  // Same learning rules as generated proposals: a positive status creates one example.
  try {
    await syncLearningExampleSafely(record);
  } catch (error) {
    console.error("Learning example sync failed for custom proposal:", error);
  }

  return { duplicates: [], record };
}
