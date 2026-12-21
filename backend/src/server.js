import http from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import { initSocketServer } from './sockets/index.js';

const server = http.createServer(app);

initSocketServer(server);

server.listen(env.port, () => {
  console.log(`Server running on http://localhost:${env.port} (${env.nodeEnv})`);
});
