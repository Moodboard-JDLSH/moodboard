import http from "node:http";
import { createApp } from "./app.js";
import { connectDb, disconnectDb } from "./config/db.js";
import { env } from "./config/env.js";
import { initCollabSocket } from "./socket/collabSocket.js";

async function start() {
  await connectDb(env.MONGODB_URI);
  const app = createApp();
  const server = http.createServer(app);
  const io = initCollabSocket(server);
  server.listen(env.PORT, () => {
    console.log(`Moodboard API listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async () => {
    io.close();
    server.close(async () => {
      await disconnectDb();
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch((err) => {
  console.error("Failed to start server:", err.message);
  process.exit(1);
});
