-- CreateTable
CREATE TABLE "AnalysisReport" (
    "id" TEXT NOT NULL,
    "jobHash" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "profileVersion" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "report" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnalysisReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AnalysisReport_profileId_idx" ON "AnalysisReport"("profileId");

-- CreateIndex
CREATE UNIQUE INDEX "AnalysisReport_jobHash_profileId_profileVersion_promptVersi_key" ON "AnalysisReport"("jobHash", "profileId", "profileVersion", "promptVersion");

-- AddForeignKey
ALTER TABLE "AnalysisReport" ADD CONSTRAINT "AnalysisReport_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "ProfileDetails"("id") ON DELETE CASCADE ON UPDATE CASCADE;

