-- CreateEnum
CREATE TYPE "BandType" AS ENUM ('INSTRUMENTAL', 'COVER', 'AUTORAL');

-- AlterTable
ALTER TABLE "Band" ADD COLUMN     "types" "BandType"[] DEFAULT ARRAY[]::"BandType"[];

-- AlterTable
ALTER TABLE "BandEpk" ADD COLUMN     "showBandType" BOOLEAN NOT NULL DEFAULT false;
