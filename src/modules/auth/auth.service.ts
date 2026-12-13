import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import env from '../../config/env.js';
import { AppError } from '../../shared/errors/app-error.js';
import { authRepository } from './auth.repository.js';
import type {
  AccessTokenPayload,
  LoginInput,
  RefreshTokenPayload,
  RegisterInput,
  SafeUser,
} from './auth.types.js';

const BCRYPT_ROUNDS = 12;
export const REFRESH_COOKIE_NAME = 'refreshToken';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function parseDurationToMs(duration: string, fallbackMs: number): number {
  const match = /^(\d+)([smhd])$/i.exec(duration.trim());
  if (!match) {
    return fallbackMs;
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();

  switch (unit) {
    case 's':
      return amount * 1000;
    case 'm':
      return amount * 60 * 1000;
    case 'h':
      return amount * 60 * 60 * 1000;
    case 'd':
      return amount * 24 * 60 * 60 * 1000;
    default:
      return fallbackMs;
  }
}

function signAccessToken(user: SafeUser, sessionId: string): string {
  const payload: AccessTokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    sid: sessionId,
  };

  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
  };

  return jwt.sign(payload, env.JWT_ACCESS_SECRET, options);
}

function signRefreshToken(userId: number): { token: string; tokenHash: string; expiresAt: Date } {
  const payload: RefreshTokenPayload = {
    sub: userId,
    jti: crypto.randomUUID(),
  };

  const options: SignOptions = {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn'],
  };

  const token = jwt.sign(payload, env.JWT_REFRESH_SECRET, options);
  const ttlMs = parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000);

  return {
    token,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + ttlMs),
  };
}

export const authService = {
  async register(input: RegisterInput): Promise<{
    user: SafeUser;
    accessToken: string;
    refreshToken: string;
    refreshMaxAgeMs: number;
  }> {
    const existing = await authRepository.findUserByEmail(input.email);
    if (existing) {
      throw new AppError(409, 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const user = await authRepository.createUser({
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'USER',
    });

    const sessionId = crypto.randomUUID();
    const accessToken = signAccessToken(user, sessionId);
    const refresh = signRefreshToken(user.id);

    await authRepository.replaceUserRefreshSession({
      sessionId,
      userId: user.id,
      tokenHash: refresh.tokenHash,
      expiresAt: refresh.expiresAt,
    });

    return {
      user,
      accessToken,
      refreshToken: refresh.token,
      refreshMaxAgeMs: parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000),
    };
  },

  async login(input: LoginInput): Promise<{
    user: SafeUser;
    accessToken: string;
    refreshToken: string;
    refreshMaxAgeMs: number;
  }> {
    const userRecord = await authRepository.findUserByEmail(input.email);
    if (!userRecord) {
      throw new AppError(401, 'Invalid email or password.');
    }

    const isPasswordValid = await bcrypt.compare(input.password, userRecord.password_hash);
    if (!isPasswordValid) {
      throw new AppError(401, 'Invalid email or password.');
    }

    const safeUser: SafeUser = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
      role: userRecord.role,
      created_at: userRecord.created_at,
    };

    const sessionId = crypto.randomUUID();
    const accessToken = signAccessToken(safeUser, sessionId);
    const refresh = signRefreshToken(safeUser.id);

    await authRepository.replaceUserRefreshSession({
      sessionId,
      userId: safeUser.id,
      tokenHash: refresh.tokenHash,
      expiresAt: refresh.expiresAt,
    });

    return {
      user: safeUser,
      accessToken,
      refreshToken: refresh.token,
      refreshMaxAgeMs: parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000),
    };
  },

  async refresh(refreshToken?: string): Promise<{
    user: SafeUser;
    accessToken: string;
    refreshToken: string;
    refreshMaxAgeMs: number;
  }> {
    if (!refreshToken) {
      throw new AppError(401, 'Refresh token is missing.');
    }

    let decoded: RefreshTokenPayload;
    try {
      const verified = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as unknown as {
        sub?: unknown;
        jti?: unknown;
      };

      const userId =
        typeof verified.sub === 'number'
          ? verified.sub
          : typeof verified.sub === 'string'
            ? Number(verified.sub)
            : Number.NaN;

      if (!Number.isInteger(userId) || userId <= 0 || typeof verified.jti !== 'string') {
        throw new Error('Malformed refresh token payload');
      }

      decoded = {
        sub: userId,
        jti: verified.jti,
      };
    } catch {
      throw new AppError(401, 'Invalid or expired refresh token.');
    }

    const tokenHash = hashToken(refreshToken);
    const session = await authRepository.findRefreshSessionByHash(tokenHash);

    if (!session || session.user_id !== decoded.sub) {
      throw new AppError(401, 'Refresh session is invalid or has been revoked.');
    }

    if (new Date(session.expires_at).getTime() <= Date.now()) {
      await authRepository.deleteRefreshSessionByHash(tokenHash);
      throw new AppError(401, 'Refresh session has expired.');
    }

    const user = await authRepository.findSafeUserById(decoded.sub);
    if (!user) {
      await authRepository.deleteRefreshSessionByHash(tokenHash);
      throw new AppError(401, 'User account no longer exists.');
    }

     const sessionId = crypto.randomUUID();
     const nextAccessToken = signAccessToken(user, sessionId);
     const nextRefresh = signRefreshToken(user.id);

    await authRepository.replaceUserRefreshSession({
      sessionId,
      userId: user.id,
      tokenHash: nextRefresh.tokenHash,
      expiresAt: nextRefresh.expiresAt,
    });

    return {
      user,
      accessToken: nextAccessToken,
      refreshToken: nextRefresh.token,
      refreshMaxAgeMs: parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000),
    };
  },

  async logout(refreshToken?: string): Promise<void> {
    if (!refreshToken) {
      return;
    }

    const tokenHash = hashToken(refreshToken);
    await authRepository.deleteRefreshSessionByHash(tokenHash);
  },

  async getCurrentUser(userId: number): Promise<SafeUser> {
    const user = await authRepository.findSafeUserById(userId);
    if (!user) {
      throw new AppError(404, 'User not found.');
    }
    return user;
  },
};
