-- Dados da casa de show informados no pedido de contato (e na cópia que a banda recebe).
ALTER TABLE "Lead" ADD COLUMN     "venueAddress" TEXT,
ADD COLUMN     "venueCapacity" INTEGER,
ADD COLUMN     "venueInstagram" TEXT;

ALTER TABLE "ContactRequest" ADD COLUMN     "venueAddress" TEXT,
ADD COLUMN     "venueCapacity" INTEGER,
ADD COLUMN     "venueInstagram" TEXT;
