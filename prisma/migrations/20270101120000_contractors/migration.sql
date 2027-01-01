-- AlterTable
ALTER TABLE "Band" ADD COLUMN     "city" TEXT,
ADD COLUMN     "contractorSearch" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "contractorShowPhone" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "state" TEXT;

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "fromContractor" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "state" TEXT,
ADD COLUMN     "venueName" TEXT;

-- CreateTable
CREATE TABLE "Contractor" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "sessionStamp" TEXT,
    "emailVerifiedAt" TIMESTAMP(3),
    "verifyTokenHash" TEXT,
    "verifyExpiresAt" TIMESTAMP(3),
    "passwordResetTokenHash" TEXT,
    "passwordResetExpiresAt" TIMESTAMP(3),
    "termsAcceptedAt" TIMESTAMP(3) NOT NULL,
    "venuesNoticeHiddenAt" TIMESTAMP(3),
    "disabledAt" TIMESTAMP(3),
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Contractor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContractorVenue" (
    "id" TEXT NOT NULL,
    "contractorId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "capacity" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContractorVenue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContactRequest" (
    "id" TEXT NOT NULL,
    "contractorId" TEXT NOT NULL,
    "bandId" TEXT,
    "bandName" TEXT NOT NULL,
    "leadId" TEXT,
    "venueId" TEXT,
    "venueName" TEXT,
    "eventDate" TIMESTAMP(3) NOT NULL,
    "eventType" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removedAt" TIMESTAMP(3),
    "hiredAt" TIMESTAMP(3),
    "hiredDate" TIMESTAMP(3),
    "startTime" TEXT,
    "endTime" TEXT,
    "place" TEXT,
    "valueCents" INTEGER,

    CONSTRAINT "ContactRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Contractor_email_key" ON "Contractor"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Contractor_verifyTokenHash_key" ON "Contractor"("verifyTokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "Contractor_passwordResetTokenHash_key" ON "Contractor"("passwordResetTokenHash");

-- CreateIndex
CREATE INDEX "ContractorVenue_contractorId_name_idx" ON "ContractorVenue"("contractorId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "ContactRequest_leadId_key" ON "ContactRequest"("leadId");

-- CreateIndex
CREATE INDEX "ContactRequest_contractorId_eventDate_idx" ON "ContactRequest"("contractorId", "eventDate");

-- CreateIndex
CREATE INDEX "ContactRequest_bandId_idx" ON "ContactRequest"("bandId");

-- CreateIndex
CREATE INDEX "ContactRequest_venueId_idx" ON "ContactRequest"("venueId");

-- CreateIndex
CREATE INDEX "Band_contractorSearch_state_city_idx" ON "Band"("contractorSearch", "state", "city");

-- AddForeignKey
ALTER TABLE "ContractorVenue" ADD CONSTRAINT "ContractorVenue_contractorId_fkey" FOREIGN KEY ("contractorId") REFERENCES "Contractor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContactRequest" ADD CONSTRAINT "ContactRequest_contractorId_fkey" FOREIGN KEY ("contractorId") REFERENCES "Contractor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContactRequest" ADD CONSTRAINT "ContactRequest_bandId_fkey" FOREIGN KEY ("bandId") REFERENCES "Band"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContactRequest" ADD CONSTRAINT "ContactRequest_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContactRequest" ADD CONSTRAINT "ContactRequest_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "ContractorVenue"("id") ON DELETE SET NULL ON UPDATE CASCADE;

