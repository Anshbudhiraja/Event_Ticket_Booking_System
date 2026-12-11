import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import util from 'node:util';
import bcrypt from 'bcryptjs';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getConnection } from '../src/config/database.js';
import env from '../src/config/env.js';

// 1. SEED LOGGER SETUP
const logDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

const infoStream = fs.createWriteStream(path.join(logDir, 'seed-info.log'), { flags: 'a' });
const errorStream = fs.createWriteStream(path.join(logDir, 'seed-error.log'), { flags: 'a' });

const formatMessage = (level: string, args: unknown[]): string => {
  const timestamp = new Date().toISOString();
  const message = util.format(...args);
  return `[${timestamp}] [${level}] ${message}\n`;
};

const seedLogger = {
  info: (...args: unknown[]) => {
    console.log(...args);
    infoStream.write(formatMessage('INFO', args));
  },
  warn: (...args: unknown[]) => {
    console.warn(...args);
    infoStream.write(formatMessage('WARN', args));
  },
  error: (...args: unknown[]) => {
    console.error(...args);
    errorStream.write(formatMessage('ERROR', args));
  },
};

// 2. CLI PROMPT UTILITIES
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const askQuestion = (promptText: string): Promise<string> =>
  new Promise((resolve) => {
    rl.question(promptText, (answer) => {
      resolve(answer.trim());
    });
  });

// 3. PRE-FLIGHT MIGRATION & TABLE CHECKS (MYSQL)
const REQUIRED_TABLES = ['users', 'events', 'bookings', 'refresh_sessions'] as const;

interface TableCountRow extends RowDataPacket {
  table_count: number;
}

interface TableNameRow extends RowDataPacket {
  table_name: string;
}

interface MigrationRow extends RowDataPacket {
  migration_name: string;
}

interface AdminUserRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
}

interface ExistingUserRow extends RowDataPacket {
  id: number;
  email: string;
  role: 'USER' | 'ADMIN';
}

const verifyMigrations = async (connection: PoolConnection): Promise<void> => {
  seedLogger.info('🔍 Checking MySQL migrations and required tables...');

  const [historyCheck] = await connection.query<TableCountRow[]>(
    `
    SELECT COUNT(*) AS table_count
    FROM information_schema.tables
    WHERE table_schema = ?
      AND table_name = 'migrations_history'
    `,
    [env.DB_NAME],
  );

  if ((historyCheck[0]?.table_count ?? 0) === 0) {
    throw new Error(
      "Missing 'migrations_history' table. Run migrations first before seeding.",
    );
  }

  const placeholders = REQUIRED_TABLES.map(() => '?').join(', ');
  const [physicalTables] = await connection.query<TableNameRow[]>(
    `
    SELECT TABLE_NAME AS table_name
    FROM information_schema.tables
    WHERE table_schema = ?
      AND table_type = 'BASE TABLE'
      AND TABLE_NAME IN (${placeholders})
    `,
    [env.DB_NAME, ...REQUIRED_TABLES],
  );

  const existingSet = new Set(physicalTables.map((row) => row.table_name));
  const missingTables = REQUIRED_TABLES.filter((table) => !existingSet.has(table));

  if (missingTables.length > 0) {
    throw new Error(
      `Missing required tables in '${env.DB_NAME}': ${missingTables.join(', ')}. Run migrations first.`,
    );
  }

  const [executedRows] = await connection.query<MigrationRow[]>(
    'SELECT migration_name FROM migrations_history',
  );

  if (executedRows.length === 0) {
    throw new Error('migrations_history is empty. No recorded migrations found.');
  }

  seedLogger.info('✅ MySQL migrations and required tables verified.');
};

const isValidEmail = (email: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const promptAdminCredentials = async (): Promise<{
  name: string;
  email: string;
  password: string;
}> => {
  let name = '';
  while (name.length < 2 || name.length > 120) {
    name = await askQuestion('👤 Enter ADMIN Name (2-120 chars): ');
    if (name.length < 2 || name.length > 120) {
      seedLogger.warn('❌ Name must be between 2 and 120 characters.');
    }
  }

  let email = '';
  while (!isValidEmail(email) || email.length > 255) {
    email = await askQuestion('📧 Enter ADMIN Email: ');
    if (!isValidEmail(email) || email.length > 255) {
      seedLogger.warn('❌ Please enter a valid email address.');
    }
  }

  let password = '';
  while (password.length < 8) {
    password = await askQuestion('🔑 Enter ADMIN Password (min 8 chars): ');
    if (password.length < 8) {
      seedLogger.warn('❌ Password must be at least 8 characters long.');
    }
  }

  return {
    name,
    email: email.toLowerCase(),
    password,
  };
};

const createAdminIfNoneExists = async (connection: PoolConnection): Promise<void> => {
  const [existingAdmins] = await connection.query<AdminUserRow[]>(
    `SELECT id, name, email FROM users WHERE role = 'ADMIN' LIMIT 1`,
  );

  if (existingAdmins.length > 0) {
    const admin = existingAdmins[0]!;
    throw new Error(`ADMIN already exists (${admin.email}, id: ${admin.id}).`);
  }

  seedLogger.warn('⚠️ No ADMIN found in database. Please enter details to create ADMIN:');
  const { name, email, password } = await promptAdminCredentials();
  const passwordHash = await bcrypt.hash(password, 12);

  const [existingUsers] = await connection.query<ExistingUserRow[]>(
    'SELECT id, email, role FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1',
    [email],
  );

  if (existingUsers.length > 0) {
    const targetUser = existingUsers[0]!;
    throw new Error(
      `A user (${targetUser.role}) with email '${email}' (id: ${targetUser.id}) already exists.`,
    );
  }

  const [insertResult] = await connection.query<ResultSetHeader>(
    `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'ADMIN')`,
    [name, email, passwordHash],
  );

  seedLogger.info(`✅ ADMIN created successfully: ${email} (id: ${insertResult.insertId})`);
};

const closeStreamsAndExit = async (exitCode: number): Promise<void> => {
  rl.close();

  await Promise.all([
    new Promise<void>((resolve) => infoStream.end(() => resolve())),
    new Promise<void>((resolve) => errorStream.end(() => resolve())),
  ]);

  process.exit(exitCode);
};

// 4. MAIN ORCHESTRATOR
const runAdminSeed = async (): Promise<void> => {
  let connection: PoolConnection | undefined;

  try {
    seedLogger.info('🚀 Starting MySQL Admin Seeder...');
    connection = await getConnection();
    await connection.ping();
    seedLogger.info('✅ Connected to MySQL database.');

    await verifyMigrations(connection);
    await createAdminIfNoneExists(connection);

    seedLogger.info('🎉 Admin seed check finished.');
    await closeStreamsAndExit(0);
  } catch (error) {
    if (error instanceof Error) {
      seedLogger.error(`🚨 Fatal Admin Seeder Error: ${error.message}`, error.stack ?? '');
    } else {
      seedLogger.error('🚨 Fatal Admin Seeder Error:', error);
    }
    await closeStreamsAndExit(1);
  } finally {
    connection?.release();
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  void runAdminSeed();
}

export default runAdminSeed;