import './test-env.js';
import { fileURLToPath } from 'node:url';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import testEnv from './test-env.js';
import { closeTestDatabase, getTestConnection } from './test-db.js';

interface TableExistsRow extends RowDataPacket {
  table_count: number;
}

interface BaseTableRow extends RowDataPacket {
  table_name: string;
}

const rollbackTestMigrations = async (): Promise<void> => {
  if (!testEnv.DB_NAME.toLowerCase().includes('test')) {
    throw new Error(`Refusing to roll back non-test database '${testEnv.DB_NAME}'.`);
  }

  let connection: PoolConnection | undefined;

  try {
    connection = await getTestConnection();
    console.log(`🔍 Checking test database '${testEnv.DB_NAME}' for existing migrations...`);

    const [historyCheck] = await connection.query<TableExistsRow[]>(
      `
      SELECT COUNT(*) AS table_count
      FROM information_schema.tables
      WHERE table_schema = ?
        AND table_name = 'migrations_history'
      `,
      [testEnv.DB_NAME],
    );

    if ((historyCheck[0]?.table_count ?? 0) === 0) {
      console.log(
        `✨ No migrations_history table found in '${testEnv.DB_NAME}'. Nothing to roll back.`,
      );
      return;
    }

    const [tables] = await connection.query<BaseTableRow[]>(
      `
      SELECT TABLE_NAME AS table_name
      FROM information_schema.tables
      WHERE table_schema = ?
        AND table_type = 'BASE TABLE'
      `,
      [testEnv.DB_NAME],
    );

    if (tables.length === 0) {
      console.log(`✨ No tables found in '${testEnv.DB_NAME}'. Nothing to roll back.`);
      return;
    }

    console.log(`🔄 Starting total test database rollback on '${testEnv.DB_NAME}'...`);
    console.log('--------------------------------------------------');
    console.log(`⏳ Dropping ${tables.length} table(s) in '${testEnv.DB_NAME}'...`);

    const safeDbName = `\`${String(testEnv.DB_NAME).replace(/`/g, '``')}\``;

    // In MySQL, DDL statements (DROP TABLE) cause an implicit commit,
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

    console.log(`✅ Successfully dropped all tables in '${testEnv.DB_NAME}'.`);
    console.log('--------------------------------------------------');
    console.log('🎉 Wiped out! All test database tables rolled back successfully.');
  } catch (error) {
    if (error instanceof Error) {
      console.error('❌ Test batch rollback critical error:', error.message);
    } else {
      console.error('❌ Test batch rollback critical error:', error);
    }
    process.exitCode = 1;
  } finally {
    connection?.release();
    await closeTestDatabase();
  }
};

export default rollbackTestMigrations;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  rollbackTestMigrations().then(() => {
    process.exit(process.exitCode ?? 0);
  });
}
