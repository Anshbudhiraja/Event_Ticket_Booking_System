import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { getConnection } from '../src/config/database.js';
import env from '../src/config/env.js';
import { logger } from '../src/shared/logger/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface TableExistsRow extends RowDataPacket {
  table_count: number;
}

interface BaseTableRow extends RowDataPacket {
  table_name: string;
}

const rollbackMigrations = async (): Promise<void> => {
  let connection: PoolConnection | undefined;

  try {
    connection = await getConnection();
    console.log('🔍 Checking database for existing migrations...');
    logger.info('Checking MySQL database for existing migrations before rollback.');

    const [historyCheck] = await connection.query<TableExistsRow[]>(
      `
      SELECT COUNT(*) AS table_count
      FROM information_schema.tables
      WHERE table_schema = ?
        AND table_name = 'migrations_history'
      `,
      [env.DB_NAME],
    );

    if ((historyCheck[0]?.table_count ?? 0) === 0) {
      console.log('✨ No migrations_history table found. Nothing to roll back.');
      return;
    }

    const [tables] = await connection.query<BaseTableRow[]>(
      `
      SELECT TABLE_NAME AS table_name
      FROM information_schema.tables
      WHERE table_schema = ?
        AND table_type = 'BASE TABLE'
      `,
      [env.DB_NAME],
    );

    if (tables.length === 0) {
      console.log('✨ No tables found in database. Nothing to roll back.');
      return;
    }

    console.log('🔄 Starting total database rollback...');
    logger.warn(`Rolling back all tables in MySQL database '${env.DB_NAME}'.`);
    console.log('--------------------------------------------------');
    console.log(`⏳ Dropping ${tables.length} table(s) in '${env.DB_NAME}'...`);

    const safeDbName = `\`${String(env.DB_NAME).replace(/`/g, '``')}\``;

    // Note: In MySQL, DDL statements (DROP TABLE) cause an implicit commit,
    // so disabling foreign key checks for the session is used instead of a DDL transaction.
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    try {
      for (const row of tables) {
        if (!row.table_name) continue;
        const safeTableName = `\`${String(row.table_name).replace(/`/g, '``')}\``;
        await connection.query(`DROP TABLE IF EXISTS ${safeDbName}.${safeTableName}`);
      }
    } finally {
      await connection.query('SET FOREIGN_KEY_CHECKS = 1');
    }

    console.log('✅ Successfully dropped all tables and reversed migrations.');
    logger.info(`Successfully dropped all tables in MySQL database '${env.DB_NAME}'.`);
    console.log('--------------------------------------------------');
    console.log('🎉 Wiped out! All tables rolled back successfully.');
  } catch (error) {
    if (error instanceof Error) {
      console.error('❌ Critical error during batch rollback:', error.message);
      logger.error('Critical error during MySQL batch rollback:', error);
    } else {
      console.error('❌ Critical error during batch rollback:', error);
      logger.error('Critical error during MySQL batch rollback:', error);
    }
    process.exitCode = 1;
  } finally {
    connection?.release();
  }
};

export default rollbackMigrations;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  rollbackMigrations().then(() => {
    process.exit(process.exitCode ?? 0);
  });
}
