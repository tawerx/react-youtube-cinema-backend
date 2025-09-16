/*
  Warnings:

  - You are about to drop the `sessions` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[socket_id]` on the table `users` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `socket_id` to the `users` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "public"."sessions" DROP CONSTRAINT "sessions_roomId_fkey";

-- DropForeignKey
ALTER TABLE "public"."sessions" DROP CONSTRAINT "sessions_userId_fkey";

-- AlterTable
ALTER TABLE "public"."users" ADD COLUMN     "socket_id" TEXT NOT NULL;

-- DropTable
DROP TABLE "public"."sessions";

-- CreateIndex
CREATE UNIQUE INDEX "users_socket_id_key" ON "public"."users"("socket_id");
