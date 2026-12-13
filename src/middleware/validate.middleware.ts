import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodIssue, type ZodTypeAny } from 'zod';
import { AppError } from '../shared/errors/app-error.js';

declare global {
  namespace Express {
    interface Locals {
      validated?: {
        body?: unknown;
        query?: unknown;
        params?: unknown;
        headers?: unknown;
        cookies?: unknown;
      };
    }
  }
}

function normalizeHeaders(
  rawHeaders: Request['headers'],
): Record<string, string | string[] | undefined> {
  const normalized: Record<string, string | string[] | undefined> = {};
  for (const [key, value] of Object.entries(rawHeaders)) {
    normalized[key.toLowerCase()] = value;
  }
  return normalized;
}

export const validate = (schema: ZodTypeAny) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validData = (await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
        headers: normalizeHeaders(req.headers),
        cookies: req.cookies ?? {},
      })) as {
        body?: unknown;
        query?: unknown;
        params?: unknown;
        headers?: unknown;
        cookies?: unknown;
      };

      if (validData.body !== undefined) {
        req.body = validData.body;
      }

      if (validData.query !== undefined) {
        Object.defineProperty(req, 'query', {
          value: validData.query,
          enumerable: true,
          configurable: true,
          writable: true,
        });
      }

      if (validData.params !== undefined) {
        Object.defineProperty(req, 'params', {
          value: validData.params,
          enumerable: true,
          configurable: true,
          writable: true,
        });
      }

      res.locals.validated = validData;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const message = error.issues
          .map((err: ZodIssue) => {
            const field = err.path.length > 0 ? err.path.join('.') : 'request';
            return `${field} - ${err.message}`;
          })
          .join(', ');
        next(new AppError(400, `Validation Error: ${message}`));
      } else {
        next(error);
      }
    }
  };
};
