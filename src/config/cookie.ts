import cookieParser, { type CookieParseOptions } from 'cookie-parser';
import type { CookieOptions, RequestHandler } from 'express';
import env from './env.js';

const cookieParseOptions: CookieParseOptions = {};

export const cookieParserMiddleware: RequestHandler = cookieParser(undefined, cookieParseOptions);

export function getRefreshCookieOptions(maxAgeMs = 7 * 24 * 60 * 60 * 1000): CookieOptions {
  const isProduction = env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/api/auth',
    maxAge: maxAgeMs,
  };
}

export function getClearRefreshCookieOptions(): CookieOptions {
  const isProduction = env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/api/auth',
  };
}

export default cookieParserMiddleware;