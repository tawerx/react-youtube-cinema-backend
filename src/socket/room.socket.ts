import { Server, Socket } from "socket.io";
import { prisma } from "../prisma";

export type setVideo = {
  roomId: string;
  selectedVideo: {
    videoId: string;
    title: string;
    image: string;
    channel: string;
  };
};

export const handleDisconnectSocket = async (io: Server, socket: Socket) => {
  try {
    const user = await prisma.user.findUnique({
      where: {
        socketId: socket.id,
      },
    });

    if (user) {
      const roomId = await prisma.roomMember.findFirst({
        where: {
          userId: user.id,
        },
        select: {
          roomId: true,
        },
      });

      if (roomId && roomId.roomId) {
        socket.leave(roomId.roomId);
        await prisma.roomMember.deleteMany({
          where: {
            roomId: roomId.roomId,
            userId: user.id,
          },
        });

        await prisma.user.delete({
          where: {
            id: user.id,
          },
        });

        const users = await prisma.roomMember.findMany({
          where: {
            roomId: roomId.roomId,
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

        if (users.length === 0) {
          await prisma.room.delete({
            where: {
              id: roomId.roomId,
            },
          });
        } else {
          const adminExist = await prisma.roomMember.findFirst({
            where: {
              roomId: roomId.roomId,
              role: "ADMIN",
            },
          });
          if (!adminExist) {
            const newAdmin = await prisma.roomMember.findFirst({
              where: {
                roomId: roomId.roomId,
                role: "USER",
              },
              select: {
                userId: true,
                user: {
                  select: {
                    socketId: true,
                  },
                },
              },
            });

            if (newAdmin) {
              await prisma.roomMember.update({
                where: {
                  roomId_userId: {
                    userId: newAdmin.userId,
                    roomId: roomId.roomId,
                  },
                },
                data: {
                  role: "ADMIN",
                },
              });
              io.to(newAdmin.user.socketId).emit("role", { role: "ADMIN" });
            }
          }

          const users = await prisma.roomMember.findMany({
            where: {
              roomId: roomId.roomId,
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

          io.in(roomId.roomId).emit("getUsers", { users });
        }
      } else {
        await prisma.user.delete({
          where: {
            socketId: socket.id,
          },
        });
      }
    }
  } catch (error) {
    console.log(error);
  }
};

export function roomSocket(io: Server, socket: Socket) {
  socket.on("getRooms", async () => {
    try {
      const rooms = await prisma.room.findMany({
        select: {
          id: true,
          currentVideoId: true,
          currentVideoTitle: true,
          currentVideoTimeMs: true,
          currentVideoChannel: true,
          currentVideoImageUrl: true,
          _count: {
            select: {
              members: true,
            },
          },
        },
        where: {
          visibility: "PUBLIC",
        },
      });

      socket.emit("getRooms:ok", rooms);
    } catch (error) {
      console.log(error);
    }
  });

  socket.on("createRoom", async ({ visibility }) => {
    try {
      const room = await prisma.room.create({
        data: {
          visibility,
          currentVideoId: "",
          currentVideoTitle: "",
          currentVideoTimeMs: 0,
          currentVideoChannel: "",
          currentVideoImageUrl: "",
        },
        select: {
          id: true,
        },
      });

      const user = await prisma.user.findUnique({
        where: {
          socketId: socket.id,
        },
      });

      if (user) {
        await prisma.roomMember.create({
          data: {
            roomId: room.id,
            userId: user.id,
            role: "ADMIN",
            isHost: true,
          },
        });
      }

      socket.join(room.id);
      io.to(socket.id).emit("createRoom:ok", { roomId: room.id });
      io.to(socket.id).emit("role", { role: "ADMIN" });
    } catch (error) {
      console.log(error);
    }
  });

  socket.on("getRoomInfo", async ({ roomId }) => {
    try {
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

      const roomInfo = await prisma.room.findFirst({
        where: {
          id: roomId,
        },
        select: {
          currentVideoId: true,
          currentVideoTitle: true,
          currentVideoTimeMs: true,
          currentVideoChannel: true,
          currentVideoImageUrl: true,
        },
      });

      const user = await prisma.user.findFirst({
        where: {
          socketId: socket.id,
        },
        select: {
          memberships: {
            select: {
              role: true,
            },
          },
        },
      });

      const userRole = user?.memberships[0]?.role;

      socket.emit("getInfo", { roomInfo });
      io.to(socket.id).emit("role", { role: userRole });
      io.in(roomId).emit("getUsers", { users });
    } catch (error) {
      console.log(error);
    }
  });

  socket.on("setVideo", async ({ roomId, selectedVideo }: setVideo) => {
    try {
      await prisma.room.update({
        where: {
          id: roomId,
        },
        data: {
          currentVideoId: selectedVideo.videoId,
          currentVideoTitle: selectedVideo.title,
          currentVideoTimeMs: 0,
          currentVideoChannel: selectedVideo.channel,
          currentVideoImageUrl: selectedVideo.image,
        },
      });

      const video = await prisma.room.findUnique({
        where: {
          id: roomId,
        },
        select: {
          currentVideoId: true,
          currentVideoTitle: true,
          currentVideoTimeMs: true,
          currentVideoChannel: true,
          currentVideoImageUrl: true,
        },
      });

      io.in(roomId).emit("getVideo", { video });
    } catch (error) {
      console.log(error);
    }
  });

  socket.on(
    "joinRoom",
    async ({ nickName, roomId }: { nickName: string; roomId: string }) => {
      try {
        await prisma.user.update({
          where: {
            socketId: socket.id,
          },
          data: {
            username: nickName,
          },
        });

        const user = await prisma.user.findUnique({
          where: {
            socketId: socket.id,
          },
        });

        if (user) {
          await prisma.roomMember.create({
            data: {
              roomId,
              userId: user.id,
              role: "USER",
              isHost: false,
              currentTimeMs: 0,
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

        socket.join(roomId);
        io.in(roomId).emit("getUsers", { users });
        socket.emit("role", { role: "USER" });
      } catch (error) {
        console.log(error);
      }
    }
  );

  socket.on("checkRoom", async ({ roomId }: { roomId: string }) => {
    try {
      const roomExist = await prisma.room.findFirst({
        where: {
          id: roomId,
        },
      });

      if (roomExist) {
        socket.join(roomId);
        io.to(socket.id).emit("getAnswerAboutRoom", { answer: true });
      } else {
        io.to(socket.id).emit("getAnswerAboutRoom", { answer: false });
      }
    } catch (error) {
      console.log(error);
    }
  });

  socket.on("disconnectRoom", async () => {
    try {
      await handleDisconnectSocket(io, socket);
    } catch (error) {
      console.log(error);
    }
  });

  socket.on("disconnect", async () => {
    try {
      await handleDisconnectSocket(io, socket);
    } catch (error) {
      console.log(error);
    }
  });
}
