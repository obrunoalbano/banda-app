-- CreateTable
CREATE TABLE "BandSubscription" (
    "bandId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "subscriptionId" TEXT,
    "status" TEXT,
    "cycle" "PlanCycle",
    "nextChargeOn" TIMESTAMP(3),
    "accessUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BandSubscription_pkey" PRIMARY KEY ("bandId")
);

-- CreateIndex
CREATE UNIQUE INDEX "BandSubscription_customerId_key" ON "BandSubscription"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "BandSubscription_subscriptionId_key" ON "BandSubscription"("subscriptionId");

-- AddForeignKey
ALTER TABLE "BandSubscription" ADD CONSTRAINT "BandSubscription_bandId_fkey" FOREIGN KEY ("bandId") REFERENCES "Band"("id") ON DELETE CASCADE ON UPDATE CASCADE;
