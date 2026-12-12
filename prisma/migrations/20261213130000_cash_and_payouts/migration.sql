-- AlterEnum
ALTER TYPE "FinanceCategory" ADD VALUE 'INTEGRANTES';

-- AlterTable
ALTER TABLE "Band" ADD COLUMN     "cashOpeningCents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "cashOpeningDate" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "FinanceEntry" ADD COLUMN     "lineupMemberId" TEXT;

-- CreateIndex
CREATE INDEX "FinanceEntry_bandId_paidAt_idx" ON "FinanceEntry"("bandId", "paidAt");

-- CreateIndex
CREATE INDEX "FinanceEntry_lineupMemberId_idx" ON "FinanceEntry"("lineupMemberId");

-- AddForeignKey
ALTER TABLE "FinanceEntry" ADD CONSTRAINT "FinanceEntry_lineupMemberId_fkey" FOREIGN KEY ("lineupMemberId") REFERENCES "LineupMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

