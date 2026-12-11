import dotenv from 'dotenv';
dotenv.config();

const getEnv = (key: string, required = false, fallback = ''): string => {
  const value = process.env[key];
  if (required && !value) {
    console.error(`❌ FATAL: Missing required environment variable: ${key}`);
    process.exit(1);
  }
  return value || fallback;
};

const env = {
  NODE_ENV: getEnv('NODE_ENV', false, 'development'),
  PORT: Number(getEnv('PORT', false, '3000')),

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

export default env;