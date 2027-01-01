-- AlterTable
ALTER TABLE "BandReview" ADD COLUMN     "showId" TEXT,
ALTER COLUMN "contractorId" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "BandReview_showId_key" ON "BandReview"("showId");

-- AddForeignKey
ALTER TABLE "BandReview" ADD CONSTRAINT "BandReview_showId_fkey" FOREIGN KEY ("showId") REFERENCES "Show"("id") ON DELETE SET NULL ON UPDATE CASCADE;
