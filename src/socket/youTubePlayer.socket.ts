import { Server, Socket } from "socket.io";
import { prisma } from "../prisma";

export const playerSocket = (io: Server, socket: Socket) => {
  socket.on(
    "syncAdmin",
    async ({ roomId, time }: { roomId: string; time: number }) => {
      try {
        await prisma.room.update({
          where: { id: roomId },
          data: { currentVideoTimeMs: time },
        });

        io.in(roomId).emit("getUsersTime", { currentTime: time });
        io.in(roomId).emit("syncUsersByAdmin", { currentTime: time });
      } catch (error) {
        console.log(error);
      }
    }
  );

  socket.on("syncUser", async ({ roomId }: { roomId: string }) => {
    try {
      const user = await prisma.user.findFirst({
        where: {
          socketId: socket.id,
        },
        select: {
          id: true,
        },
      });

      if (user) {
        const roomTime = await prisma.room.findFirst({
          where: {
            id: roomId,
          },
          select: {
            currentVideoTimeMs: true,
          },
        });

        if (roomTime && roomTime.currentVideoTimeMs) {
          await prisma.roomMember.update({
            where: {
              roomId_userId: {
                roomId: roomId,
                userId: user.id,
              },
            },
            data: {
              currentTimeMs: roomTime.currentVideoTimeMs,
            },
          });

          socket.emit("syncUsersToRoomTime", {
            time: roomTime.currentVideoTimeMs,
          });
        }
      }
    } catch (error) {
      console.log(error);
    }
  });

  socket.on(
    "socketTime",
    async ({ roomId, time }: { roomId: string; time: number }) => {
      try {
        const user = await prisma.user.findFirst({
          where: {
            socketId: socket.id,
          },
          select: {
            id: true,
          },
        });

        if (user) {
          await prisma.roomMember.update({
            where: {
              roomId_userId: {
                roomId: roomId,
                userId: user.id,
              },
            },
            data: {
              currentTimeMs: time,
            },
          });
        }

        const users = await prisma.roomMember.findMany({
          where: {
            roomId,
          },
          select: {
            role: true,
            currentTimeMs: true,
            user: {
              select: {
                username: true,
                socketId: true,
              },
            },
          },
        });

        io.in(roomId).emit("getUsers", { users });
      } catch (error) {
        console.log(error);
      }
    }
  );

  socket.on(
    "roomTime",
    async ({ roomId, time }: { roomId: string; time: number }) => {
      try {
        await prisma.room.update({
          where: { id: roomId },
          data: { currentVideoTimeMs: time },
        });
      } catch (error) {
        console.log(error);
      }
    }
  );

  socket.on("adminPause", async ({ roomId }: { roomId: string }) => {
    try {
      io.in(roomId).emit("pause");
    } catch (error) {
      console.log(error);
    }
  });

  socket.on("adminPlay", async ({ roomId }: { roomId: string }) => {
    try {
      io.in(roomId).emit("play");
    } catch (error) {
      console.log(error);
    }
  });
};
