import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { getConnection } from '../src/config/database.js';
import env from '../src/config/env.js';
import { logger } from '../src/shared/logger/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface MigrationHistoryRow extends RowDataPacket {
  migration_name: string;
}

interface TableExistsRow extends RowDataPacket {
  table_count: number;
}

function splitSqlStatements(sql: string): string[] {
  const withoutComments = sql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');

  return withoutComments
    .split(';')
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
}

const runMigrations = async (): Promise<void> => {
  let connection: PoolConnection | undefined;

  try {
    connection = await getConnection();
    console.log('🔍 Checking for pending database changes...');
    logger.info('Checking for pending MySQL migrations.');

    // 1. Check if migrations_history exists in the current MySQL database
    const [tableRows] = await connection.query<TableExistsRow[]>(
      `
      SELECT COUNT(*) AS table_count
      FROM information_schema.tables
      WHERE table_schema = ?
        AND table_name = 'migrations_history'
      `,
      [env.DB_NAME],
    );

    const historyTableExists = (tableRows[0]?.table_count ?? 0) > 0;
    let executedMigrations = new Set<string>();

    // 2. Fetch already executed migrations if table exists
    if (historyTableExists) {
      const [historyRows] = await connection.query<MigrationHistoryRow[]>(
        'SELECT migration_name FROM migrations_history',
      );
      executedMigrations = new Set(historyRows.map((row) => row.migration_name));
    }

    // 3. Read migrations directory
    const migrationsDir = path.resolve(__dirname, '../migrations');
    if (!fs.existsSync(migrationsDir)) {
      console.log(`ℹ️ Migrations directory not found at ${migrationsDir}. Nothing to run.`);
      return;
    }

    // 4. Filter .sql files and sort sequentially
    const migrationFiles = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    for (const file of migrationFiles) {
      if (!executedMigrations.has(file)) {
        console.log(`🚀 Executing migration: ${file}`);
        logger.info(`Executing migration: ${file}`);

        const filePath = path.join(migrationsDir, file);
        const sql = fs.readFileSync(filePath, 'utf8');
        const statements = splitSqlStatements(sql);

        await connection.beginTransaction();
        try {
          for (const statement of statements) {
            await connection.query(statement);
          }

          await connection.query(
            'INSERT INTO migrations_history (migration_name) VALUES (?)',
            [file],
          );

          await connection.commit();
          console.log(`✅ Completed migration: ${file}`);
          console.log('-----------------------------------------------');
        } catch (error) {
          await connection.rollback();
          throw error;
        }
      }
    }

    console.log('🎉 Database migration check complete.');
    logger.info('Database migration check complete.');
  } catch (error) {
    if (error instanceof Error) {
      console.error('❌ Migration engine critical failure:', error.message);
      logger.error('Migration engine critical failure:', error);
    } else {
      console.error('❌ Migration engine critical failure:', error);
      logger.error('Migration engine critical failure:', error);
    }
    process.exitCode = 1;
  } finally {
    connection?.release();
  }
};

export default runMigrations;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runMigrations().then(() => {
    process.exit(process.exitCode ?? 0);
  });
}