import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { authRepository } from '../modules/auth/auth.repository.js';
import type { AccessTokenPayload, UserRole } from '../modules/auth/auth.types.js';
import { AppError } from '../shared/errors/app-error.js';

declare global {
  namespace Express {
    interface Request {
      user?: AccessTokenPayload;
    }
  }
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new AppError(401, 'Authentication required. Please provide a Bearer token.'));
    return;
  }

  const match = /^Bearer\s+(\S+)$/i.exec(authHeader.trim());
  if (!match) {
    next(new AppError(401, 'Authentication required. Please provide a Bearer token.'));
    return;
  }

  const token = match[1].trim();
  if (!token) {
    next(new AppError(401, 'Authentication token is empty.'));
    return;
  }

  try {
    const verified = jwt.verify(token, env.JWT_ACCESS_SECRET) as unknown as {
      sub?: unknown;
      email?: unknown;
      role?: unknown;
      sid?: unknown;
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
      (verified.role !== 'USER' && verified.role !== 'ADMIN') ||
      typeof verified.sid !== 'string' ||
      verified.sid.length === 0
    ) {
      next(new AppError(401, 'Invalid or expired access token.'));
      return;
    }

    const activeSession = await authRepository.findActiveRefreshSessionBySessionId(
      verified.sid,
      userId,
    );

    if (!activeSession) {
      next(new AppError(401, 'Session has been revoked or expired. Please log in again.'));
      return;
    }

    req.user = {
      sub: userId,
      email: verified.email,
      role: verified.role,
      sid: verified.sid,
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
