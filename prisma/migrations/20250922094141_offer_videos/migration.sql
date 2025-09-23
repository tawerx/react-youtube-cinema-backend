-- AlterTable
ALTER TABLE "public"."rooms" ADD COLUMN     "duration_iso" TEXT,
ADD COLUMN     "duration_sec" INTEGER;

-- CreateTable
CREATE TABLE "public"."offer_videos" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "video_id" TEXT NOT NULL,
    "duration_iso" TEXT,
    "duration_sec" INTEGER,
    "channel" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "offer_videos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "offer_videos_video_id_key" ON "public"."offer_videos"("video_id");

-- AddForeignKey
ALTER TABLE "public"."offer_videos" ADD CONSTRAINT "offer_videos_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "public"."rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."offer_videos" ADD CONSTRAINT "offer_videos_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
