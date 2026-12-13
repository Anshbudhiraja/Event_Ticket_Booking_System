import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import env from './env.js';
import { logger } from '../shared/logger/logger.js';
import { AppError } from '../shared/errors/app-error.js';

const pool: Pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 20,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

console.log(`🗄️ MySQL pool initialized for database: '${env.DB_NAME}'`);
logger.info(`MySQL pool initialized for database '${env.DB_NAME}'.`);

export async function query<T extends RowDataPacket[] | ResultSetHeader>(
  sql: string,
  params?: unknown[],
): Promise<[T, mysql.FieldPacket[]]> {
  return pool.query<T>(sql, params);
}

export async function getConnection(): Promise<PoolConnection> {
  return pool.getConnection();
}

export async function verifyDatabaseConnection(): Promise<void> {
  let connection: PoolConnection | undefined;

  try {
    connection = await pool.getConnection();
    await connection.ping();
    console.log(`✅ MySQL database connection verified for database: '${env.DB_NAME}'.`);
    logger.info(`MySQL database connection verified for database '${env.DB_NAME}'.`);
  } catch (error) {
    console.error(`❌ Failed to connect to MySQL database '${env.DB_NAME}':`, error);
    logger.error(`Failed to connect to MySQL database '${env.DB_NAME}':`, error);
    throw new AppError(503, 'Database connection unavailable.');
  } finally {
    connection?.release();
  }
}

export default pool;