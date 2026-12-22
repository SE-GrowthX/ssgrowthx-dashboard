-- CreateEnum
CREATE TYPE "ProposalSource" AS ENUM ('AUTO', 'CUSTOM');

-- AlterTable
ALTER TABLE "SentProposal" ADD COLUMN     "jobCategory" TEXT,
ADD COLUMN     "source" "ProposalSource" NOT NULL DEFAULT 'AUTO';

-- CreateTable
CREATE TABLE "ProposalLearningExample" (
    "id" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL,
    "jobText" TEXT NOT NULL,
    "jobTextHash" TEXT NOT NULL,
    "jobCategory" TEXT,
    "coverLetter" TEXT NOT NULL,
    "proposalFormat" "ProposalType" NOT NULL,
    "status" "ProposalStatus" NOT NULL,
    "weight" INTEGER NOT NULL,
    "learnedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProposalLearningExample_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProposalLearningExample_proposalId_key" ON "ProposalLearningExample"("proposalId");

-- CreateIndex
CREATE INDEX "ProposalLearningExample_profileId_weight_idx" ON "ProposalLearningExample"("profileId", "weight");

-- CreateIndex
CREATE UNIQUE INDEX "ProposalLearningExample_profileId_jobTextHash_key" ON "ProposalLearningExample"("profileId", "jobTextHash");

-- AddForeignKey
ALTER TABLE "ProposalLearningExample" ADD CONSTRAINT "ProposalLearningExample_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "SentProposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProposalLearningExample" ADD CONSTRAINT "ProposalLearningExample_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "ProfileDetails"("id") ON DELETE CASCADE ON UPDATE CASCADE;

