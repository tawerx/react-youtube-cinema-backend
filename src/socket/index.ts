import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { roomSocket } from "./room.socket";
import { playerSocket } from "./youTubePlayer.socket";
import { userSocket } from "./user.socket";

export function initSocket(server: HttpServer) {
  const io = new Server(server, {
    cors: { origin: "*" },
    transports: ["websocket"], // удобно тестить через Postman
    path: "/socket.io",
  });

  io.on("connection", (socket) => {
    roomSocket(io, socket);
    playerSocket(io, socket);
    userSocket(io, socket);
  });

  return io;
}
