import './test-env.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import testEnv from './test-env.js';
import { closeTestDatabase, getTestConnection } from './test-db.js';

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

const runTestMigrations = async (): Promise<void> => {
  if (!testEnv.DB_NAME.toLowerCase().includes('test')) {
    throw new Error(
      `Refusing to run test migrations against non-test database '${testEnv.DB_NAME}'.`,
    );
  }

  let connection: PoolConnection | undefined;

  try {
    connection = await getTestConnection();
    console.log(`🔍 Checking pending migrations for test database '${testEnv.DB_NAME}'...`);

    const [tableRows] = await connection.query<TableExistsRow[]>(
      `
      SELECT COUNT(*) AS table_count
      FROM information_schema.tables
      WHERE table_schema = ?
        AND table_name = 'migrations_history'
      `,
      [testEnv.DB_NAME],
    );

    const historyTableExists = (tableRows[0]?.table_count ?? 0) > 0;
    let executedMigrations = new Set<string>();

    if (historyTableExists) {
      const [historyRows] = await connection.query<MigrationHistoryRow[]>(
        'SELECT migration_name FROM migrations_history',
      );
      executedMigrations = new Set(historyRows.map((row) => row.migration_name));
    }

    const migrationsDir = path.resolve(__dirname, '../../migrations');
    if (!fs.existsSync(migrationsDir)) {
      console.log(`ℹ️ Migrations directory not found at ${migrationsDir}. Nothing to run.`);
      return;
    }

    const migrationFiles = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    for (const file of migrationFiles) {
      if (!executedMigrations.has(file)) {
        console.log(`🚀 Executing test migration: ${file}`);

        const filePath = path.join(migrationsDir, file);
        const sql = fs.readFileSync(filePath, 'utf8');
        const statements = splitSqlStatements(sql);

        await connection.beginTransaction();
        try {
          for (const statement of statements) {
            await connection.query(statement);
          }

          await connection.query('INSERT INTO migrations_history (migration_name) VALUES (?)', [
            file,
          ]);

          await connection.commit();
          console.log(`✅ Completed test migration: ${file}`);
          console.log('-----------------------------------------------');
        } catch (error) {
          await connection.rollback();
          throw error;
        }
      }
    }

    console.log('🎉 Test database migration check complete.');
  } catch (error) {
    if (error instanceof Error) {
      console.error('❌ Test migration engine critical failure:', error.message);
    } else {
      console.error('❌ Test migration engine critical failure:', error);
    }
    process.exitCode = 1;
  } finally {
    connection?.release();
    await closeTestDatabase();
  }
};

export default runTestMigrations;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runTestMigrations().then(() => {
    process.exit(process.exitCode ?? 0);
  });
}
