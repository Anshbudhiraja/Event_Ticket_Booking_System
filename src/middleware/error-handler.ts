import type { NextFunction, Request, Response } from 'express';
import env from '../config/env.js';
import { AppError } from '../shared/errors/app-error.js';
import { logger } from '../shared/logger/logger.js';

function isJsonSyntaxError(err: unknown): boolean {
  if (!(err instanceof SyntaxError)) {
    return false;
  }

  const record = err as SyntaxError & { status?: number; statusCode?: number; type?: string };
  return (
    record.type === 'entity.parse.failed' ||
    record.status === 400 ||
    record.statusCode === 400 ||
    'body' in record
  );
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (isJsonSyntaxError(err)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON payload.',
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
  }

  logger.error('CRITICAL UNHANDLED ERROR:\n', err);
  console.error('❌ An internal server error occurred. Check logs/app-error.log for details.');

  return res.status(500).json({
    success: false,
    message: 'Internal Server Error',
    ...(env.NODE_ENV === 'development' && err instanceof Error ? { error: err.message } : {}),
  });
}
