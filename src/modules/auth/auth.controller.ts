import type { NextFunction, Request, Response } from 'express';
import { getClearRefreshCookieOptions, getRefreshCookieOptions } from '../../config/cookie.js';
import { AppError } from '../../shared/errors/app-error.js';
import { successResponse } from '../../shared/utils/response.js';
import type { LoginInput, RegisterInput } from './auth.types.js';
import { authService, REFRESH_COOKIE_NAME } from './auth.service.js';

export const authController = {
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const input = req.body as RegisterInput;
      const result = await authService.register(input);

      res.cookie(
        REFRESH_COOKIE_NAME,
        result.refreshToken,
        getRefreshCookieOptions(result.refreshMaxAgeMs),
      );

      successResponse(res, 201, 'User registered successfully.', {
        user: result.user,
        accessToken: result.accessToken,
      });
    } catch (error) {
      next(error);
    }
  },

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const input = req.body as LoginInput;
      const result = await authService.login(input);

      res.cookie(
        REFRESH_COOKIE_NAME,
        result.refreshToken,
        getRefreshCookieOptions(result.refreshMaxAgeMs),
      );

      successResponse(res, 200, 'Login successful.', {
        user: result.user,
        accessToken: result.accessToken,
      });
    } catch (error) {
      next(error);
    }
  },

  async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
      const result = await authService.refresh(refreshToken);

      res.cookie(
        REFRESH_COOKIE_NAME,
        result.refreshToken,
        getRefreshCookieOptions(result.refreshMaxAgeMs),
      );

      successResponse(res, 200, 'Token refreshed successfully.', {
        user: result.user,
        accessToken: result.accessToken,
      });
    } catch (error) {
      next(error);
    }
  },

  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
      await authService.logout(refreshToken);

      res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
      successResponse(res, 200, 'Logged out successfully.');
    } catch (error) {
      next(error);
    }
  },

  async me(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        next(new AppError(401, 'Authentication required.'));
        return;
      }

      const user = await authService.getCurrentUser(req.user.sub);
      successResponse(res, 200, 'Authenticated user retrieved.', { user });
    } catch (error) {
      next(error);
    }
  },
};
