import { Server, Socket } from "socket.io";
import { prisma } from "../prisma";
import { access } from "fs";
import { SelectedVideo } from "../shared/types";
import e from "express";

const JOIN_ROOM_EVENT = "rooms:room";

export type setVideo = {
  roomId: string;
  selectedVideo: {
    videoId: string;
    title: string;
    imageUrl: string;
    channel: string;
    duractionIso: string;
    duractionSec: number;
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

          const rooms = await prisma.room.findMany({
            select: {
              id: true,
              currentVideoId: true,
              currentVideoTitle: true,
              currentVideoTimeMs: true,
              currentVideoChannel: true,
              currentVideoImageUrl: true,
              durationIso: true,
              durationSec: true,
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

          io.in(JOIN_ROOM_EVENT).emit(
            "getRooms:ok",
            rooms.sort((a, b) => b.id.localeCompare(a.id))
          );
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
          durationIso: true,
          durationSec: true,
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

      socket.emit(
        "getRooms:ok",
        rooms.sort((a, b) => b.id.localeCompare(a.id))
      );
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

      const rooms = await prisma.room.findMany({
        select: {
          id: true,
          currentVideoId: true,
          currentVideoTitle: true,
          currentVideoTimeMs: true,
          currentVideoChannel: true,
          currentVideoImageUrl: true,
          durationIso: true,
          durationSec: true,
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

      io.in(JOIN_ROOM_EVENT).emit(
        "getRooms:ok",
        rooms.sort((a, b) => b.id.localeCompare(a.id))
      );

      socket.join(room.id);
      io.to(socket.id).emit("createRoom:ok", { roomId: room.id });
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
          currentVideoImageUrl: selectedVideo.imageUrl,
          durationIso: selectedVideo.duractionIso,
          durationSec: selectedVideo.duractionSec,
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
          durationIso: true,
          durationSec: true,
        },
      });

      const rooms = await prisma.room.findMany({
        select: {
          id: true,
          currentVideoId: true,
          currentVideoTitle: true,
          currentVideoTimeMs: true,
          currentVideoChannel: true,
          currentVideoImageUrl: true,
          durationIso: true,
          durationSec: true,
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

      io.in(JOIN_ROOM_EVENT).emit(
        "getRooms:ok",
        rooms.sort((a, b) => b.id.localeCompare(a.id))
      );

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
          select: {
            id: true,
            memberships: {
              select: {
                role: true,
              },
            },
          },
        });

        const roomVisiblity = await prisma.room.findFirst({
          where: {
            id: roomId,
          },
          select: {
            visibility: true,
          },
        });

        if (user && roomVisiblity?.visibility === "PUBLIC") {
          await prisma.roomMember.create({
            data: {
              roomId,
              userId: user.id,
              role: "USER",
              isHost: false,
              currentTimeMs: 0,
            },
          });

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
        } else if (
          user &&
          user.memberships[0]?.role !== "ADMIN" &&
          roomVisiblity?.visibility === "PRIVATE"
        ) {
          await prisma.joinRequest.create({
            data: {
              roomId,
              userId: user?.id,
            },
          });

          const requestUsers = await prisma.joinRequest.findMany({
            where: {
              roomId,
            },
            select: {
              user: {
                select: {
                  username: true,
                  socketId: true,
                },
              },
            },
          });

          io.in(roomId).emit("getRequestUsers", { requestUsers });
        } else if (
          user &&
          user.memberships[0]?.role === "ADMIN" &&
          roomVisiblity?.visibility === "PRIVATE"
        ) {
          socket.join(roomId);
          socket.emit("accessToJoinRoom", { access: "ACCEPT" });
        }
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
        select: {
          visibility: true,
        },
      });

      if (roomExist) {
        socket.join(roomId);
        io.to(socket.id).emit("getAnswerAboutRoom", {
          answer: true,
          visibility: roomExist.visibility,
        });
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

  socket.on("socketLeaveRoomsPage", () => {
    socket.leave(JOIN_ROOM_EVENT);
  });

  socket.on(
    "accessUserToJoinRoom",
    async ({ roomId, socketId }: { roomId: string; socketId: string }) => {
      try {
        const user = await prisma.user.findUnique({
          where: {
            socketId: socketId,
          },
          select: {
            id: true,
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

          await prisma.joinRequest.deleteMany({
            where: {
              roomId,
              userId: user.id,
            },
          });

          const requestUsers = await prisma.joinRequest.findMany({
            where: {
              roomId,
            },
            select: {
              user: {
                select: {
                  username: true,
                  socketId: true,
                },
              },
            },
          });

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

          const targetSocket = io.sockets.sockets.get(socketId);
          targetSocket?.join(roomId);

          io.in(roomId).emit("getUsers", { users });
          io.in(roomId).emit("getRequestUsers", { requestUsers });
          io.to(socketId).emit("accessToJoinRoom", { access: "ACCEPT" });
        }
      } catch (error) {
        console.log(error);
      }
    }
  );

  socket.on(
    "rejectUserToJoinRoom",
    async ({ roomId, socketId }: { roomId: string; socketId: string }) => {
      try {
        const user = await prisma.user.findUnique({
          where: {
            socketId: socketId,
          },
          select: {
            id: true,
          },
        });

        if (user) {
          await prisma.joinRequest.deleteMany({
            where: {
              roomId,
              userId: user.id,
            },
          });

          const requestUsers = await prisma.joinRequest.findMany({
            where: {
              roomId,
            },
            select: {
              user: {
                select: {
                  username: true,
                  socketId: true,
                },
              },
            },
          });

          io.in(roomId).emit("getRequestUsers", { requestUsers });
        }

        io.to(socketId).emit("accessToJoinRoom", { access: "REJECT" });
      } catch (error) {
        console.log(error);
      }
    }
  );

  socket.on(
    "setOfferVideo",
    async ({
      roomId,
      selectedVideo,
    }: {
      roomId: string;
      selectedVideo: SelectedVideo;
    }) => {
      try {
        const userId = await prisma.user.findFirst({
          where: {
            socketId: socket.id,
          },
          select: {
            id: true,
          },
        });

        if (userId) {
          await prisma.offerVideo.create({
            data: {
              channel: selectedVideo.channel,
              title: selectedVideo.title,
              videoId: selectedVideo.videoId,
              durationIso: selectedVideo.duractionIso,
              durationSec: selectedVideo.duractionSec,
              imageUrl: selectedVideo.imageUrl,
              roomId: roomId,
              userId: userId.id,
            },
          });

          const offerVideos = await prisma.offerVideo.findMany({
            where: {
              roomId: roomId,
            },
          });

          io.in(roomId).emit("getOfferVideos", { videos: offerVideos });
        }
      } catch (error) {
        console.log(error);
      }
    }
  );

  socket.on(
    "deleteOfferVideo",
    async ({ roomId, videoId }: { roomId: string; videoId: string }) => {
      try {
        await prisma.offerVideo.delete({
          where: {
            videoId: videoId,
          },
        });

        const offerVideos = await prisma.offerVideo.findMany({
          where: {
            roomId: roomId,
          },
        });

        io.in(roomId).emit("getOfferVideos", { videos: offerVideos });
      } catch (error) {
        console.log(error);
      }
    }
  );

  socket.on("disconnect", async () => {
    try {
      await handleDisconnectSocket(io, socket);
    } catch (error) {
      console.log(error);
    }
  });
}
