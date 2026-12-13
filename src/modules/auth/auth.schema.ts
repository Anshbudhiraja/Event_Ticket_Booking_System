import { z } from 'zod';

const emptyParamsSchema = z.object({}).strict();
const emptyQuerySchema = z.object({}).strict();

const commonHeadersSchema = z
  .object({
    'x-request-id': z.string().trim().min(1).max(128).optional(),
  })
  .passthrough();

const bearerHeadersSchema = z
  .object({
    authorization: z
      .string({ message: 'Authorization header is required.' })
      .trim()
      .regex(/^Bearer\s+\S+$/i, 'Authorization header must follow "Bearer <token>" format.'),
    'x-request-id': z.string().trim().min(1).max(128).optional(),
  })
  .passthrough();

const refreshCookieSchema = z
  .object({
    refreshToken: z.string().trim().min(1).optional(),
  })
  .passthrough();

export const registerRouteSchema = z.object({
  body: z
    .object({
      name: z
        .string({ message: 'Name is required.' })
        .trim()
        .min(2, 'Name must be at least 2 characters.')
        .max(120, 'Name must not exceed 120 characters.'),
      email: z
        .string({ message: 'Email is required.' })
        .trim()
        .toLowerCase()
        .email('Please provide a valid email address.')
        .max(190, 'Email must not exceed 190 characters.'),
      password: z
        .string({ message: 'Password is required.' })
        .min(8, 'Password must be at least 8 characters.')
        .max(128, 'Password must not exceed 128 characters.'),
    })
    .strict(),
  params: emptyParamsSchema,
  query: emptyQuerySchema,
  headers: commonHeadersSchema,
  cookies: z.object({}).passthrough().optional(),
});

export const loginRouteSchema = z.object({
  body: z
    .object({
      email: z
        .string({ message: 'Email is required.' })
        .trim()
        .toLowerCase()
        .email('Please provide a valid email address.')
        .max(190, 'Email must not exceed 190 characters.'),
      password: z
        .string({ message: 'Password is required.' })
        .min(1, 'Password is required.')
        .max(128, 'Password must not exceed 128 characters.'),
    })
    .strict(),
  params: emptyParamsSchema,
  query: emptyQuerySchema,
  headers: commonHeadersSchema,
  cookies: z.object({}).passthrough().optional(),
});

export const refreshRouteSchema = z.object({
  body: z.object({}).strict().optional(),
  params: emptyParamsSchema,
  query: emptyQuerySchema,
  headers: commonHeadersSchema,
  cookies: refreshCookieSchema,
});

export const logoutRouteSchema = z.object({
  body: z.object({}).strict().optional(),
  params: emptyParamsSchema,
  query: emptyQuerySchema,
  headers: commonHeadersSchema,
  cookies: refreshCookieSchema,
});

export const meRouteSchema = z.object({
  body: z.object({}).strict().optional(),
  params: emptyParamsSchema,
  query: emptyQuerySchema,
  headers: bearerHeadersSchema,
  cookies: z.object({}).passthrough().optional(),
});
