import type { Response } from 'express';

export function successResponse<T>(
  res: Response,
  statusCode = 200,
  message: string,
  data?: T,
) {
  return res.status(statusCode).json({
    success: true,
    message,
    ...(data !== undefined ? { data } : {}),
  });
}

export function failResponse(res: Response, statusCode = 400, message: string) {
  return res.status(statusCode).json({
    success: false,
    message,
  });
}