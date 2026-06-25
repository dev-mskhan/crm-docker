import http from "http";
import app from "./app.js";
import { env } from "./config/env.js";
import connectDb from "./config/db.js";
import { redisClient } from "./config/redis.js";
import { initializeSocket } from "./sockets/socket.js";
import logger from "./utils/logger.js";

const startServer = async (): Promise<void> => {
  await connectDb();

  const server = http.createServer(app);
  initializeSocket(server);

  // start background email worker (runs in same process in dev)
  if (process.env.START_EMAIL_WORKER !== "false") {
    import("./workers/email.worker.js").catch((err) => {
      // eslint-disable-next-line no-console
      console.error("Failed to start email worker", err);
    });
  }

  server.listen(env.PORT, () => {
    logger.info(`Server running on http://localhost:${env.PORT}`);
  });
};

startServer().catch((error) => {
  logger.error({ err: error }, "Failed to start server");
  process.exit(1);
});
