import http from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import { checkDatabaseConnection, disconnectDatabase } from './config/prisma.js';
import { initSocketServer } from './sockets/index.js';
import { recoverActiveAuctionTimers } from './modules/auction/auction.service.js';
import { runRoomSweep, startRoomSweeper, stopRoomSweeper } from './modules/rooms/roomSweeper.js';

const server = http.createServer(app);

initSocketServer(server);

async function startServer() {
  try {
    await checkDatabaseConnection();
    console.log('PostgreSQL connected successfully');
    await runRoomSweep();
    startRoomSweeper();
    await recoverActiveAuctionTimers();
  } catch (err) {
    console.error('Failed to connect to PostgreSQL:', err.message);
    process.exit(1);
  }

  server.listen(env.port, () => {
    console.log(`Server running on http://localhost:${env.port} (${env.nodeEnv})`);
  });
}

async function shutdown(signal) {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  stopRoomSweeper();
  server.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  shutdown('uncaughtException');
});

startServer();
