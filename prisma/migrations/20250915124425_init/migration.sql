/*
  Warnings:

  - You are about to drop the column `role` on the `users` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "public"."room_members" ADD COLUMN     "current_time_ms" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "public"."users" DROP COLUMN "role";
