-- CreateEnum
CREATE TYPE "CacheShareType" AS ENUM ('PERCENT', 'FIXED');

-- CreateTable
CREATE TABLE "LineupMember" (
    "id" TEXT NOT NULL,
    "bandId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "instrument" TEXT,
    "memberId" TEXT,
    "cacheShareType" "CacheShareType",
    "cachePercentBps" INTEGER,
    "cacheFixedCents" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LineupMember_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LineupMember_memberId_key" ON "LineupMember"("memberId");

-- CreateIndex
CREATE INDEX "LineupMember_bandId_createdAt_idx" ON "LineupMember"("bandId", "createdAt");

-- AddForeignKey
ALTER TABLE "LineupMember" ADD CONSTRAINT "LineupMember_bandId_fkey" FOREIGN KEY ("bandId") REFERENCES "Band"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineupMember" ADD CONSTRAINT "LineupMember_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "BandMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

