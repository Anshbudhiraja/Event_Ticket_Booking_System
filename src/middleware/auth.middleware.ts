import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import type { AccessTokenPayload, UserRole } from '../modules/auth/auth.types.js';
import { AppError } from '../shared/errors/app-error.js';

declare global {
  namespace Express {
    interface Request {
      user?: AccessTokenPayload;
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new AppError(401, 'Authentication required. Please provide a Bearer token.'));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next(new AppError(401, 'Authentication token is empty.'));
    return;
  }

  try {
    const verified = jwt.verify(token, env.JWT_ACCESS_SECRET) as unknown as {
      sub?: unknown;
      email?: unknown;
      role?: unknown;
    };

    const userId =
      typeof verified.sub === 'number'
        ? verified.sub
        : typeof verified.sub === 'string'
          ? Number(verified.sub)
          : Number.NaN;

    if (
      !Number.isInteger(userId) ||
      userId <= 0 ||
      typeof verified.email !== 'string' ||
      (verified.role !== 'USER' && verified.role !== 'ADMIN')
    ) {
      next(new AppError(401, 'Invalid or expired access token.'));
      return;
    }

    req.user = {
      sub: userId,
      email: verified.email,
      role: verified.role,
    };
    next();
  } catch {
    next(new AppError(401, 'Invalid or expired access token.'));
  }
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required.'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError(403, 'You do not have permission to perform this action.'));
      return;
    }

    next();
  };
}
