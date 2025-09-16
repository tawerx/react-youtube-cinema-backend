import { PrismaClient, Role, RoomVisibility, JoinStatus } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // --- 1) Очистка таблиц (для повторного запуска)
  await prisma.joinRequest.deleteMany({});
  await prisma.roomMember.deleteMany({});
  await prisma.room.deleteMany({});
  await prisma.user.deleteMany({});

  // --- 2) Пользователи
  const users = await Promise.all(
    ["alice", "bob", "carol", "dima", "eva", "frank", "gina"].map((name, i) =>
      prisma.user.create({
        data: {
          username: name,
          socketId: `socket-${name}-${i + 1}`,
        },
      })
    )
  );

  // --- 3) Комнаты
  const rooms = await Promise.all(
    Array.from({ length: 7 }).map((_, i) =>
      prisma.room.create({
        data: {
          visibility:
            i % 2 === 0 ? RoomVisibility.PUBLIC : RoomVisibility.PRIVATE,
          currentVideoId: `video-${i + 1}`,
          currentVideoTitle: `Video Title ${i + 1}`,
          currentVideoTimeMs: (i + 1) * 10000,
          currentVideoChannel: `Channel ${i + 1}`,
          currentVideoImageUrl: `https://picsum.photos/200/120?random=${i + 1}`,
        },
      })
    )
  );

  // --- 4) Участники комнат (RoomMember)
  const roomMembersData = [
    { room: 0, user: 0, role: Role.ADMIN, isHost: true },
    { room: 0, user: 1, role: Role.USER },
    { room: 1, user: 2, role: Role.ADMIN, isHost: true },
    { room: 1, user: 3, role: Role.USER },
    { room: 2, user: 4, role: Role.ADMIN, isHost: true },
    { room: 2, user: 5, role: Role.USER },
    { room: 3, user: 6, role: Role.ADMIN, isHost: true },
  ];

  await Promise.all(
    roomMembersData.map(({ room, user, role, isHost }) =>
      prisma.roomMember.create({
        data: {
          roomId: rooms[room].id,
          userId: users[user].id,
          role,
          isHost: isHost ?? false,
          currentTimeMs: 0,
        },
      })
    )
  );

  // --- 5) JoinRequests
  const joinRequestsData = [
    { room: 0, user: 2, status: JoinStatus.PENDING },
    { room: 1, user: 0, status: JoinStatus.APPROVED, decidedBy: users[2].id },
    { room: 2, user: 1, status: JoinStatus.REJECTED, decidedBy: users[4].id },
    { room: 3, user: 3, status: JoinStatus.PENDING },
    { room: 4, user: 5, status: JoinStatus.APPROVED, decidedBy: users[4].id },
    { room: 5, user: 6, status: JoinStatus.PENDING },
    { room: 6, user: 0, status: JoinStatus.APPROVED, decidedBy: users[6].id },
  ];

  await Promise.all(
    joinRequestsData.map(({ room, user, status, decidedBy }) =>
      prisma.joinRequest.create({
        data: {
          roomId: rooms[room].id,
          userId: users[user].id,
          status,
          decidedBy: decidedBy ?? null,
        },
      })
    )
  );

  console.log("Seed completed!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
