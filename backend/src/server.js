import http from 'node:http';
import app from './app.js';
import { env, validateStartupEnv } from './config/env.js';
import { checkDatabaseConnection, disconnectDatabase } from './config/prisma.js';
import { closeRedisClient } from './config/redis.js';
import { getIO, initSocketServer } from './sockets/index.js';
import { recoverActiveAuctionTimers } from './modules/auction/auction.service.js';
import { runRoomSweep, startRoomSweeper, stopRoomSweeper } from './modules/rooms/roomSweeper.js';

const server = http.createServer(app);
initSocketServer(server);

let isShuttingDown = false;

server.on('error', (err) => {
  console.error(`HTTP server error on port ${env.port}:`, err.message);
  process.exit(1);
});

async function startServer() {
  try {
    validateStartupEnv();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  try {
    await checkDatabaseConnection();
    console.log('PostgreSQL connected successfully');
  } catch (err) {
    console.error('Failed to connect to PostgreSQL:', err.message);
    process.exit(1);
  }

  try {
    await runRoomSweep();
    startRoomSweeper();
    await recoverActiveAuctionTimers();
  } catch (err) {
    console.error('Startup recovery failed:', err.message);
    process.exit(1);
  }

  server.listen(env.port, () => {
    console.log(`Server running on http://localhost:${env.port} (${env.nodeEnv})`);
  });
}

async function shutdown(signal, exitCode = 0) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`\n${signal} received. Shutting down gracefully...`);

  const forceTimer = setTimeout(() => {
    console.error('Graceful shutdown timed out; forcing exit.');
    process.exit(exitCode || 1);
  }, 10_000);
  forceTimer.unref?.();

  try {
    stopRoomSweeper();
    const io = getIO();
    if (io) {
      await new Promise((resolve) => io.close(() => resolve()));
    }
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(() => resolve()));
    await Promise.allSettled([closeRedisClient(), disconnectDatabase()]);
  } catch (err) {
    console.error('Error during shutdown:', err.message);
  } finally {
    clearTimeout(forceTimer);
    process.exit(exitCode);
  }
}

process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('SIGTERM', () => shutdown('SIGTERM', 0));
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
  shutdown('unhandledRejection', 1);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  shutdown('uncaughtException', 1);
});

startServer();
