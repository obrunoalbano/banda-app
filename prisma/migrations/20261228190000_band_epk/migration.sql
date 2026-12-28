-- CreateEnum
CREATE TYPE "VideoProvider" AS ENUM ('YOUTUBE', 'VIMEO');

-- CreateTable
CREATE TABLE "BandEpk" (
    "bandId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "tagline" TEXT,
    "release" TEXT,
    "coverPath" TEXT,
    "coverWidth" INTEGER,
    "coverHeight" INTEGER,
    "coverFocus" INTEGER NOT NULL DEFAULT 50,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BandEpk_pkey" PRIMARY KEY ("bandId")
);

-- CreateTable
CREATE TABLE "EpkPhoto" (
    "id" TEXT NOT NULL,
    "bandId" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EpkPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EpkVideo" (
    "id" TEXT NOT NULL,
    "bandId" TEXT NOT NULL,
    "provider" "VideoProvider" NOT NULL,
    "videoId" TEXT NOT NULL,
    "videoHash" TEXT,
    "title" TEXT NOT NULL,
    "thumbnailUrl" TEXT,
    "position" INTEGER NOT NULL,

    CONSTRAINT "EpkVideo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EpkTestimonial" (
    "id" TEXT NOT NULL,
    "bandId" TEXT NOT NULL,
    "quote" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "role" TEXT,
    "position" INTEGER NOT NULL,

    CONSTRAINT "EpkTestimonial_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EpkPhoto_bandId_position_idx" ON "EpkPhoto"("bandId", "position");

-- CreateIndex
CREATE INDEX "EpkVideo_bandId_position_idx" ON "EpkVideo"("bandId", "position");

-- CreateIndex
CREATE INDEX "EpkTestimonial_bandId_position_idx" ON "EpkTestimonial"("bandId", "position");

-- AddForeignKey
ALTER TABLE "BandEpk" ADD CONSTRAINT "BandEpk_bandId_fkey" FOREIGN KEY ("bandId") REFERENCES "Band"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EpkPhoto" ADD CONSTRAINT "EpkPhoto_bandId_fkey" FOREIGN KEY ("bandId") REFERENCES "BandEpk"("bandId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EpkVideo" ADD CONSTRAINT "EpkVideo_bandId_fkey" FOREIGN KEY ("bandId") REFERENCES "BandEpk"("bandId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EpkTestimonial" ADD CONSTRAINT "EpkTestimonial_bandId_fkey" FOREIGN KEY ("bandId") REFERENCES "BandEpk"("bandId") ON DELETE CASCADE ON UPDATE CASCADE;
