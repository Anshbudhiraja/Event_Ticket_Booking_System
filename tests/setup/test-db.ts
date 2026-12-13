import './test-env.js';
import type { PoolConnection } from 'mysql2/promise';
import pool, { getConnection, verifyDatabaseConnection } from '../../src/config/database.js';
import testEnv from './test-env.js';

export const getTestConnection = async (): Promise<PoolConnection> => {
  return getConnection();
};

export const pingTestDatabase = async (): Promise<void> => {
  await verifyDatabaseConnection();
};

export const resetTestDatabase = async (): Promise<void> => {
  if (!testEnv.DB_NAME.toLowerCase().includes('test')) {
    throw new Error(`Refusing to truncate non-test database '${testEnv.DB_NAME}'.`);
  }

  const conn = await getTestConnection();
  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    await conn.query('TRUNCATE TABLE refresh_sessions');
    await conn.query('TRUNCATE TABLE bookings');
    await conn.query('TRUNCATE TABLE events');
    await conn.query('TRUNCATE TABLE users');
  } finally {
    try {
      await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    } finally {
      conn.release();
    }
  }
};

export const closeTestDatabase = async (): Promise<void> => {
  await pool.end();
};
