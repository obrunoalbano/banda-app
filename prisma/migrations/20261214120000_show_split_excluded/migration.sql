-- AlterTable
ALTER TABLE "Show" ADD COLUMN     "splitExcludedIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

