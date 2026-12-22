-- CreateTable
CREATE TABLE "TempJob" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "profileName" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL,
    "jobUrl" TEXT,
    "jobUrlKey" TEXT,
    "jobText" TEXT NOT NULL,
    "jobTextHash" TEXT NOT NULL,
    "relevantInfo" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TempJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TempJob_expiresAt_idx" ON "TempJob"("expiresAt");

-- CreateIndex
CREATE INDEX "TempJob_userId_idx" ON "TempJob"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "TempJob_userId_profileId_jobTextHash_key" ON "TempJob"("userId", "profileId", "jobTextHash");

-- AddForeignKey
ALTER TABLE "TempJob" ADD CONSTRAINT "TempJob_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "ProfileDetails"("id") ON DELETE CASCADE ON UPDATE CASCADE;

