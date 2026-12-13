import { z } from 'zod';

const emptyBodySchema = z.object({}).strict().optional();
const emptyParamsSchema = z.object({}).strict();
const emptyQuerySchema = z.object({}).strict();

const authHeadersSchema = z
  .object({
    authorization: z
      .string({ message: 'Authorization header is required.' })
      .trim()
      .regex(/^Bearer\s+\S+$/i, 'Authorization header must follow "Bearer <token>" format.')
      .optional(),
    'x-request-id': z.string().trim().min(1).max(128).optional(),
  })
  .passthrough();

const bookingIdParamSchema = z
  .object({
    id: z
      .string({ message: 'Booking ID is required.' })
      .trim()
      .regex(/^\d+$/, 'Booking ID must be a positive integer.')
      .transform((val) => Number(val))
      .refine((val) => Number.isSafeInteger(val) && val > 0, 'Booking ID must be greater than 0.'),
  })
  .strict();

export const createBookingRouteSchema = z.object({
  body: z
    .object({
      eventId: z
        .number({ message: 'eventId is required.' })
        .int('eventId must be an integer.')
        .positive('eventId must be a positive integer.'),
      tickets: z
        .number({ message: 'tickets is required.' })
        .int('tickets must be an integer.')
        .min(1, 'tickets must be at least 1.')
        .max(20, 'tickets must not exceed 20 per booking.'),
    })
    .strict(),
  params: emptyParamsSchema,
  query: emptyQuerySchema,
  headers: authHeadersSchema,
  cookies: z.object({}).passthrough().optional(),
});

export const getMyBookingsRouteSchema = z.object({
  body: emptyBodySchema,
  params: emptyParamsSchema,
  query: z
    .object({
      status: z.enum(['CONFIRMED', 'CANCELLED']).optional(),
      page: z
        .string()
        .trim()
        .regex(/^\d+$/, 'Page must be a positive integer.')
        .transform(Number)
        .refine((val) => val >= 1, 'Page must be at least 1.')
        .optional()
        .default(1),
      limit: z
        .string()
        .trim()
        .regex(/^\d+$/, 'Limit must be a positive integer.')
        .transform(Number)
        .refine((val) => val >= 1 && val <= 100, 'Limit must be between 1 and 100.')
        .optional()
        .default(10),
    })
    .strict(),
  headers: authHeadersSchema,
  cookies: z.object({}).passthrough().optional(),
});

export const getBookingByIdRouteSchema = z.object({
  body: emptyBodySchema,
  params: bookingIdParamSchema,
  query: emptyQuerySchema,
  headers: authHeadersSchema,
  cookies: z.object({}).passthrough().optional(),
});

export const cancelBookingRouteSchema = z.object({
  body: emptyBodySchema,
  params: bookingIdParamSchema,
  query: emptyQuerySchema,
  headers: authHeadersSchema,
  cookies: z.object({}).passthrough().optional(),
});