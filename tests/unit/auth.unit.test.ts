import '../setup/test-env.js';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { describe, expect, it, vi } from 'vitest';
import testEnv from '../setup/test-env.js';
import { authenticate, authorize } from '../../src/middleware/auth.middleware.js';
import { validate } from '../../src/middleware/validate.middleware.js';
import { loginRouteSchema, meRouteSchema, refreshRouteSchema, registerRouteSchema } from '../../src/modules/auth/auth.schema.js';
import { AppError } from '../../src/shared/errors/app-error.js';

function createMockRes() {
  return {
    locals: {} as Record<string, unknown>,
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    cookie: vi.fn().mockReturnThis(),
    clearCookie: vi.fn().mockReturnThis(),
  } as unknown as Response;
}

describe('Auth Module Unit Tests', () => {
  describe('Zod Schemas & validate() Middleware', () => {
    it('normalizes email, trims fields, and passes valid register payload', async () => {
      const middleware = validate(registerRouteSchema);
      const req = {
        body: {
          name: '  Ansh Test  ',
          email: '  USER@EXAMPLE.COM  ',
          password: 'Password123!',
        },
        params: {},
        query: {},
        headers: { 'x-request-id': 'req-123' },
        cookies: {},
      } as unknown as Request;
      const res = createMockRes();
      const next = vi.fn() as unknown as NextFunction;

      await middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(next).toHaveBeenCalledWith();
      expect(req.body).toEqual({
        name: 'Ansh Test',
        email: 'user@example.com',
        password: 'Password123!',
      });
    });

    it('rejects unexpected body fields (e.g. role escalation) with 400 AppError', async () => {
      const middleware = validate(registerRouteSchema);
      const req = {
        body: {
          name: 'Hacker User',
          email: 'hacker@example.com',
          password: 'Password123!',
          role: 'ADMIN',
        },
        params: {},
        query: {},
        headers: {},
        cookies: {},
      } as unknown as Request;
      const res = createMockRes();
      const next = vi.fn() as unknown as NextFunction;

      await middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      const err = (next as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][0];
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(400);
    });

    it('rejects unexpected query or param keys on /api/auth/login', async () => {
      const middleware = validate(loginRouteSchema);
      const req = {
        body: {
          email: 'user@example.com',
          password: 'Password123!',
        },
        params: { extra: '1' },
        query: { debug: 'true' },
        headers: {},
        cookies: {},
      } as unknown as Request;
      const res = createMockRes();
      const next = vi.fn() as unknown as NextFunction;

      await middleware(req, res, next);

      const err = (next as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][0];
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(400);
    });

    it('validates Authorization header format on meRouteSchema', async () => {
      const middleware = validate(meRouteSchema);
      const req = {
        body: undefined,
        params: {},
        query: {},
        headers: { authorization: 'InvalidTokenFormat' },
        cookies: {},
      } as unknown as Request;
      const res = createMockRes();
      const next = vi.fn() as unknown as NextFunction;

      await middleware(req, res, next);

      const err = (next as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][0];
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(400);
    });

    it('accepts refreshRouteSchema with optional cookie', async () => {
      const middleware = validate(refreshRouteSchema);
      const req = {
        body: undefined,
        params: {},
        query: {},
        headers: {},
        cookies: { refreshToken: 'sample.refresh.token' },
      } as unknown as Request;
      const res = createMockRes();
      const next = vi.fn() as unknown as NextFunction;

      await middleware(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });
  });

  describe('authenticate & authorize Middleware', () => {
    it('rejects missing Authorization header with 401', () => {
      const req = { headers: {} } as unknown as Request;
      const res = createMockRes();
      const next = vi.fn() as unknown as NextFunction;

      authenticate(req, res, next);

      const err = (next as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][0];
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(401);
    });

    it('attaches decoded user for valid access token and enforces role checks', () => {
      const token = jwt.sign(
        { sub: 42, email: 'admin@example.com', role: 'ADMIN' },
        testEnv.JWT_ACCESS_SECRET,
        { expiresIn: '15m' },
      );

      const req = {
        headers: { authorization: `Bearer ${token}` },
      } as unknown as Request;
      const res = createMockRes();
      const nextAuth = vi.fn() as unknown as NextFunction;

      authenticate(req, res, nextAuth);
      expect(nextAuth).toHaveBeenCalledWith();
      expect(req.user).toEqual({
        sub: 42,
        email: 'admin@example.com',
        role: 'ADMIN',
      });

      const nextAdmin = vi.fn() as unknown as NextFunction;
      authorize('ADMIN')(req, res, nextAdmin);
      expect(nextAdmin).toHaveBeenCalledWith();

      const nextUserOnly = vi.fn() as unknown as NextFunction;
      authorize('USER')(req, res, nextUserOnly);
      const roleErr = (nextUserOnly as unknown as { mock: { calls: unknown[][] } }).mock
        .calls[0][0];
      expect(roleErr).toBeInstanceOf(AppError);
      expect((roleErr as AppError).statusCode).toBe(403);
    });
  });
});
