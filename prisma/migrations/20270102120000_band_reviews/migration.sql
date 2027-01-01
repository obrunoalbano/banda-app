-- CreateEnum
CREATE TYPE "TestimonialStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REFUSED');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'TESTIMONIAL_RECEIVED';

-- CreateTable
CREATE TABLE "BandReview" (
    "id" TEXT NOT NULL,
    "contractorId" TEXT NOT NULL,
    "bandId" TEXT NOT NULL,
    "stars" INTEGER,
    "quote" TEXT,
    "author" TEXT,
    "role" TEXT,
    "testimonialStatus" "TestimonialStatus",
    "testimonialSentAt" TIMESTAMP(3),
    "testimonialAnsweredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BandReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BandReview_bandId_testimonialStatus_idx" ON "BandReview"("bandId", "testimonialStatus");

-- CreateIndex
CREATE UNIQUE INDEX "BandReview_contractorId_bandId_key" ON "BandReview"("contractorId", "bandId");

-- AddForeignKey
ALTER TABLE "BandReview" ADD CONSTRAINT "BandReview_contractorId_fkey" FOREIGN KEY ("contractorId") REFERENCES "Contractor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BandReview" ADD CONSTRAINT "BandReview_bandId_fkey" FOREIGN KEY ("bandId") REFERENCES "Band"("id") ON DELETE CASCADE ON UPDATE CASCADE;
