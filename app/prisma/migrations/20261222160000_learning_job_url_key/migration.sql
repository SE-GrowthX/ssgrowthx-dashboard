-- Second identity for a learned job: the Upwork job key, next to the text hash.

-- AlterTable
ALTER TABLE "ProposalLearningExample" ADD COLUMN "jobUrlKey" TEXT;

-- Backfill from the proposal the example was built from.
UPDATE "ProposalLearningExample" AS ple
SET "jobUrlKey" = sp."jobUrlKey"
FROM "SentProposal" AS sp
WHERE sp.id = ple."proposalId"
  AND ple."jobUrlKey" IS NULL;

-- Keep one example per (profile, job key). The survivor is the highest weight,
-- then the most recently learned, then the smallest id: the same rule as pickPrimary.
DELETE FROM "ProposalLearningExample" AS a
USING "ProposalLearningExample" AS b
WHERE a."profileId" = b."profileId"
  AND a."jobUrlKey" IS NOT NULL
  AND a."jobUrlKey" = b."jobUrlKey"
  AND a.id <> b.id
  AND (
    b.weight > a.weight
    OR (b.weight = a.weight AND b."learnedAt" > a."learnedAt")
    OR (b.weight = a.weight AND b."learnedAt" = a."learnedAt" AND b.id < a.id)
  );

-- CreateIndex
CREATE UNIQUE INDEX "ProposalLearningExample_profileId_jobUrlKey_key" ON "ProposalLearningExample"("profileId", "jobUrlKey");
