-- AlterTable
ALTER TABLE "public"."rooms" ADD COLUMN     "current_video_channel" TEXT,
ADD COLUMN     "current_video_image_url" TEXT,
ALTER COLUMN "current_video_time_ms" DROP NOT NULL;
