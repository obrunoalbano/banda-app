-- CreateEnum
CREATE TYPE "AccessLevel" AS ENUM ('VIEW', 'EDIT');

-- AlterTable
ALTER TABLE "Band" ADD COLUMN     "inviteLinkProfileId" TEXT;

-- AlterTable
ALTER TABLE "BandMember" ADD COLUMN     "profileId" TEXT;

-- CreateTable
CREATE TABLE "BandProfile" (
    "id" TEXT NOT NULL,
    "bandId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "administrativo" "AccessLevel",
    "financeiro" "AccessLevel",
    "marketing" "AccessLevel",
    "configuracoes" "AccessLevel",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BandProfile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BandProfile_bandId_name_key" ON "BandProfile"("bandId", "name");

-- CreateIndex
CREATE INDEX "BandMember_profileId_idx" ON "BandMember"("profileId");

-- AddForeignKey
ALTER TABLE "Band" ADD CONSTRAINT "Band_inviteLinkProfileId_fkey" FOREIGN KEY ("inviteLinkProfileId") REFERENCES "BandProfile"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BandMember" ADD CONSTRAINT "BandMember_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "BandProfile"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BandProfile" ADD CONSTRAINT "BandProfile_bandId_fkey" FOREIGN KEY ("bandId") REFERENCES "Band"("id") ON DELETE CASCADE ON UPDATE CASCADE;

