-- AlterTable
ALTER TABLE "SentProposal" ADD COLUMN     "refNumber" SERIAL NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "SentProposal_refNumber_key" ON "SentProposal"("refNumber");

