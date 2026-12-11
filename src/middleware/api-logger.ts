import type { NextFunction, Request, Response } from 'express';
import { logger } from '../shared/logger/logger.js';

export const apiLogger = (req: Request, res: Response, next: NextFunction): void => {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    const logMessage = `API HTTP: ${req.method} ${req.originalUrl} - Status: ${res.statusCode} - ${duration}ms`;

    if (res.statusCode >= 400) {
      logger.error(logMessage);
    } else {
      logger.info(logMessage);
    }
  });

  next();
};