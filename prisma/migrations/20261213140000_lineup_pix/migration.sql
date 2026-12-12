-- CreateEnum
CREATE TYPE "PixKeyType" AS ENUM ('CPF', 'TELEFONE', 'OUTRO');

-- AlterTable
ALTER TABLE "LineupMember" ADD COLUMN     "pixKey" TEXT,
ADD COLUMN     "pixKeyType" "PixKeyType";

