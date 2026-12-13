import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

const testEnvPath = path.resolve(process.cwd(), '.env.test');
if (fs.existsSync(testEnvPath)) {
  dotenv.config({ path: testEnvPath, override: true });
}

const getEnv = (key: string, required = false, fallback = ''): string => {
  const value = process.env[key];
  if (required && !value) {
    console.error(`❌ FATAL: Missing required test environment variable: ${key}`);
    process.exit(1);
  }
  return value || fallback;
};

const testEnv = {
  NODE_ENV: getEnv('NODE_ENV', false, 'test'),
  PORT: Number(getEnv('PORT', false, '3001')),

  DB_HOST: getEnv('DB_HOST', true),
  DB_PORT: Number(getEnv('DB_PORT', true)),
  DB_USER: getEnv('DB_USER', true),
  DB_PASSWORD: getEnv('DB_PASSWORD', true),
  DB_NAME: getEnv('DB_NAME', true),

  JWT_ACCESS_SECRET: getEnv('JWT_ACCESS_SECRET', true),
  JWT_REFRESH_SECRET: getEnv('JWT_REFRESH_SECRET', true),
  JWT_ACCESS_EXPIRES_IN: getEnv('JWT_ACCESS_EXPIRES_IN', false, '15m'),
  JWT_REFRESH_EXPIRES_IN: getEnv('JWT_REFRESH_EXPIRES_IN', false, '7d'),

  REDIS_HOST: getEnv('REDIS_HOST', false, 'localhost'),
  REDIS_PORT: Number(getEnv('REDIS_PORT', false, '6379')),

  CORS_ORIGIN: getEnv('CORS_ORIGIN', false, 'http://localhost:5173'),
  FRONTEND_URL: getEnv('FRONTEND_URL', false, 'http://localhost:5173'),
} as const;

if (!fs.existsSync(testEnvPath) && !testEnv.DB_NAME.toLowerCase().includes('test')) {
  console.error(`❌ FATAL: Refusing to run test environment against non-test database '${testEnv.DB_NAME}'.`);
  process.exit(1);
}

if (!testEnv.DB_NAME.toLowerCase().includes('test')) {
  console.error(`❌ FATAL: Refusing to run test environment against non-test database '${testEnv.DB_NAME}'.`);
  process.exit(1);
}

export default testEnv;
