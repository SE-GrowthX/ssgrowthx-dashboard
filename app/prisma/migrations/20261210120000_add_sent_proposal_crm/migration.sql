-- CreateEnum
CREATE TYPE "ProposalStatus" AS ENUM ('SENT', 'VIEWED', 'REPLIED', 'INTERVIEW', 'HIRED', 'NOT_HIRED', 'CLOSED');

-- CreateEnum
CREATE TYPE "ProposalType" AS ENUM ('PROJECT', 'MILESTONE');

-- CreateTable
CREATE TABLE "SentProposal" (
    "id" TEXT NOT NULL,
    "profileId" TEXT,
    "profileName" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL,
    "jobUrl" TEXT,
    "jobText" TEXT NOT NULL,
    "jobUrlKey" TEXT,
    "jobTextHash" TEXT NOT NULL,
    "analysis" TEXT NOT NULL,
    "matchScore" INTEGER,
    "proposalType" "ProposalType" NOT NULL,
    "coverLetter" TEXT NOT NULL,
    "milestonePlan" JSONB,
    "jobQuestions" JSONB,
    "screeningAnswers" JSONB,
    "sentBy" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "ProposalStatus" NOT NULL DEFAULT 'SENT',
    "statusChangedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SentProposal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProposalStatusChange" (
    "id" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "fromStatus" "ProposalStatus",
    "toStatus" "ProposalStatus" NOT NULL,
    "changedBy" TEXT NOT NULL,
    "note" TEXT,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProposalStatusChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SentProposal_status_idx" ON "SentProposal"("status");

-- CreateIndex
CREATE INDEX "SentProposal_profileName_idx" ON "SentProposal"("profileName");

-- CreateIndex
CREATE INDEX "SentProposal_sentAt_idx" ON "SentProposal"("sentAt");

-- CreateIndex
CREATE INDEX "SentProposal_jobUrlKey_idx" ON "SentProposal"("jobUrlKey");

-- CreateIndex
CREATE INDEX "SentProposal_jobTextHash_idx" ON "SentProposal"("jobTextHash");

-- CreateIndex
CREATE INDEX "ProposalStatusChange_proposalId_changedAt_idx" ON "ProposalStatusChange"("proposalId", "changedAt");

-- AddForeignKey
ALTER TABLE "SentProposal" ADD CONSTRAINT "SentProposal_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "ProfileDetails"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProposalStatusChange" ADD CONSTRAINT "ProposalStatusChange_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "SentProposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

