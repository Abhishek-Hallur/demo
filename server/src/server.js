import { app } from './app.js';
import { disconnectDb } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { pathToFileURL } from 'node:url';

let server;

async function start() {
  server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'SafeRoad API listening');
  });
}

async function shutdown(signal) {
  logger.info({ signal }, 'Graceful shutdown initiated');
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDb();
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start().catch((err) => {
    logger.error({ err }, 'Failed to start SafeRoad server');
    process.exit(1);
  });
}

export default app;
