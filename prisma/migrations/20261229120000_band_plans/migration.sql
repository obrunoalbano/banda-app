-- CreateEnum
CREATE TYPE "PlanCycle" AS ENUM ('MENSAL', 'ANUAL');

-- AlterTable
ALTER TABLE "Band" ADD COLUMN     "freeAcceptedAt" TIMESTAMP(3),
ADD COLUMN     "freeRepertoireIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "proRequestedAt" TIMESTAMP(3),
ADD COLUMN     "proRequestedCycle" "PlanCycle",
ADD COLUMN     "proUntil" TIMESTAMP(3),
ADD COLUMN     "trialEndsOn" TIMESTAMP(3);

-- Bandas que já existem: o Pro conta a partir do lançamento dos planos (dia desta migration).
-- Cadastradas antes de o site anunciar os planos: 60 dias. Depois disso: os 15 dias prometidos.
UPDATE "Band"
SET "trialEndsOn" = date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo')
  + CASE WHEN "createdAt" < TIMESTAMP '2026-12-28 23:19:43' THEN INTERVAL '60 days' ELSE INTERVAL '15 days' END;
