import { Server, Socket } from "socket.io";
import { prisma } from "../prisma";

export const userSocket = (io: Server, socket: Socket) => {
  socket.on("socketConnect", async ({ nickName }) => {
    try {
      await prisma.user.create({
        data: {
          socketId: socket.id,
          username: nickName,
        },
      });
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
