import { Server } from "http";
import { Server as SocketServer } from "socket.io";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import logger from "../utils/logger.js";
import type { TokenPayload } from "../modules/auth/auth.types.js";
import { registerTaskEvents } from "./taskSocket.js";

export const initializeSocket = (server: Server): void => {
  const io = new SocketServer(server, {
    cors: {
      origin: env.CLIENT_ORIGIN,
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.access_token || socket.handshake.headers.cookie?.toString().split("access_token=")[1];

    if (!token) {
      return next(new Error("Authentication required"));
    }

    try {
      const payload = jwt.verify(token as string, env.ACCESS_TOKEN_SECRET) as TokenPayload;
      socket.data.user = payload;
      socket.join(payload.tenantId);
      next();
    } catch (error: unknown) {
      logger.warn({ err: error }, "Socket authentication failed");
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    registerTaskEvents(socket);
  });
};
