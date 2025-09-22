import express from "express";
import { createServer } from "http";
import cors from "cors";
import { initSocket } from "./socket";

const app = express();
app.use(cors());
app.use(express.json());
const server = createServer(app);

initSocket(server);

server.listen(7000, () => {
  console.log("serv start 7000");
});
