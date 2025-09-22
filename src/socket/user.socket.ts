import { Server, Socket } from "socket.io";
import { prisma } from "../prisma";

const JOIN_ROOM_EVENT = "rooms:room";

export const userSocket = (io: Server, socket: Socket) => {
  socket.on("socketConnect", async ({ nickName }) => {
    try {
      await prisma.user.create({
        data: {
          socketId: socket.id,
          username: nickName,
        },
      });

      socket.join(JOIN_ROOM_EVENT);
    } catch (error) {
      console.log(error);
    }
  });

  socket.on("setUsername", async ({ nickName }) => {
    try {
      await prisma.user.update({
        where: {
          socketId: socket.id,
        },
        data: {
          username: nickName,
        },
      });
    } catch (error) {
      console.log(error);
    }
  });
};
