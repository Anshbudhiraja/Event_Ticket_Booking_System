import 'dotenv/config';
import type { Server } from 'node:http';
import app from './app.js';
import pool, { verifyDatabaseConnection } from './config/database.js';
import env from './config/env.js';
import { logger } from './shared/logger/logger.js';

const startServer = async (): Promise<void> => {
  let server: Server | undefined;

  try {
    console.log(`Bootstrapping application in ${env.NODE_ENV} mode...`);
    logger.info(`Starting server initialization in ${env.NODE_ENV} mode.`);

    await verifyDatabaseConnection();

    server = app.listen(env.PORT, () => {
      console.log(`🚀 Server successfully started and listening on port ${env.PORT}`);
      logger.info(`Server listening on port ${env.PORT}`);
    });

    const gracefulShutdown = async (signal: string) => {
      console.log(`\n🛑 Received ${signal}. Shutting down server gracefully...`);
      logger.info(`Received ${signal}. Shutting down server gracefully.`);

      if (server) {
        server.close(async () => {
          console.log('✅ HTTP server closed. No longer accepting connections.');
          await pool.end();
          console.log('✅ Database connection pool gracefully closed.');
          process.exit(0);
        });
      } else {
        await pool.end();
        process.exit(0);
      }
    };

    process.on('SIGINT', () => {
      void gracefulShutdown('SIGINT');
    });
    process.on('SIGTERM', () => {
      void gracefulShutdown('SIGTERM');
    });
  } catch (error) {
    console.error('❌ Server initialization failed. Check logs/app-error.log for details.');
    logger.error('❌ FATAL: Server initialization failed:', error);
    await pool.end();
    process.exit(1);
  }
};

process.on('uncaughtException', async (err: Error) => {
  console.error('💥 UNCAUGHT EXCEPTION! Shutting down forcefully...', err);
  logger.error('UNCAUGHT EXCEPTION:', err);
  await pool.end();
  process.exit(1);
});

process.on('unhandledRejection', async (err: unknown) => {
  console.error('💥 UNHANDLED REJECTION! Shutting down forcefully...', err);
  logger.error('UNHANDLED REJECTION:', err);
  await pool.end();
  process.exit(1);
});

void startServer();
