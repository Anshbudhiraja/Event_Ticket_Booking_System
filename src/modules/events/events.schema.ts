import { z } from 'zod';

const emptyBodySchema = z.object({}).strict().optional();
const emptyParamsSchema = z.object({}).strict();
const emptyQuerySchema = z.object({}).strict();

const commonHeadersSchema = z
  .object({
    'x-request-id': z.string().trim().min(1).max(128).optional(),
  })
  .passthrough();

const adminHeadersSchema = z
  .object({
    authorization: z
      .string({ message: 'Authorization header is required.' })
      .trim()
      .regex(/^Bearer\s+\S+$/i, 'Authorization header must follow "Bearer <token>" format.')
      .optional(),
    'x-request-id': z.string().trim().min(1).max(128).optional(),
  })
  .passthrough();

const eventIdParamSchema = z
  .object({
    id: z
      .string({ message: 'Event ID is required.' })
      .trim()
      .regex(/^\d+$/, 'Event ID must be a positive integer.')
      .transform((val) => Number(val))
      .refine((val) => Number.isSafeInteger(val) && val > 0, 'Event ID must be greater than 0.'),
  })
  .strict();

export const createEventRouteSchema = z.object({
  body: z
    .object({
      eventCode: z
        .string({ message: 'Event code is required.' })
        .trim()
        .toUpperCase()
        .min(2, 'Event code must be at least 2 characters.')
        .max(50, 'Event code must not exceed 50 characters.')
        .regex(/^[A-Z0-9_-]+$/, 'Event code may only contain A-Z, 0-9, hyphens, and underscores.'),
      name: z
        .string({ message: 'Name is required.' })
        .trim()
        .min(2, 'Name must be at least 2 characters.')
        .max(255, 'Name must not exceed 255 characters.'),
      venue: z
        .string({ message: 'Venue is required.' })
        .trim()
        .min(2, 'Venue must be at least 2 characters.')
        .max(255, 'Venue must not exceed 255 characters.'),
      category: z
        .string({ message: 'Category is required.' })
        .trim()
        .min(2, 'Category must be at least 2 characters.')
        .max(100, 'Category must not exceed 100 characters.'),
      eventDate: z
        .string({ message: 'Event date is required.' })
        .trim()
        .refine((val) => !Number.isNaN(Date.parse(val)), 'Event date must be a valid ISO date.'),
      totalSeats: z
        .number({ message: 'Total seats is required.' })
        .int('Total seats must be an integer.')
        .min(1, 'Total seats must be at least 1.')
        .max(1000000, 'Total seats must not exceed 1,000,000.'),
      ticketPricePaise: z
        .number({ message: 'Ticket price in paise is required.' })
        .int('Ticket price in paise must be an integer.')
        .min(0, 'Ticket price cannot be negative.')
        .max(1000000000, 'Ticket price exceeds allowed maximum.'),
    })
    .strict(),
  params: emptyParamsSchema,
  query: emptyQuerySchema,
  headers: adminHeadersSchema,
  cookies: z.object({}).passthrough().optional(),
});

export const getUpcomingEventsRouteSchema = z.object({
  body: emptyBodySchema,
  params: emptyParamsSchema,
  query: z
    .object({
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
  headers: commonHeadersSchema,
  cookies: z.object({}).passthrough().optional(),
});

export const searchEventsRouteSchema = z.object({
  body: emptyBodySchema,
  params: emptyParamsSchema,
  query: z
    .object({
      q: z.string().trim().min(1).max(255).optional(),
      venue: z.string().trim().min(1).max(255).optional(),
      category: z.string().trim().min(1).max(100).optional(),
      eventCode: z.string().trim().toUpperCase().min(1).max(50).optional(),
      fromDate: z
        .string()
        .trim()
        .refine((val) => !Number.isNaN(Date.parse(val)), 'fromDate must be a valid date.')
        .optional(),
      toDate: z
        .string()
        .trim()
        .refine((val) => !Number.isNaN(Date.parse(val)), 'toDate must be a valid date.')
        .optional(),
      minPricePaise: z
        .string()
        .trim()
        .regex(/^\d+$/, 'minPricePaise must be a non-negative integer.')
        .transform(Number)
        .optional(),
      maxPricePaise: z
        .string()
        .trim()
        .regex(/^\d+$/, 'maxPricePaise must be a non-negative integer.')
        .transform(Number)
        .optional(),
      onlyAvailable: z
        .enum(['true', 'false'])
        .optional()
        .transform((val) => val === 'true'),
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
  headers: commonHeadersSchema,
  cookies: z.object({}).passthrough().optional(),
});

export const getEventByIdRouteSchema = z.object({
  body: emptyBodySchema,
  params: eventIdParamSchema,
  query: emptyQuerySchema,
  headers: commonHeadersSchema,
  cookies: z.object({}).passthrough().optional(),
});

export const updateEventRouteSchema = z.object({
  body: z
    .object({
      eventCode: z
        .string()
        .trim()
        .toUpperCase()
        .min(2)
        .max(50)
        .regex(/^[A-Z0-9_-]+$/, 'Event code may only contain A-Z, 0-9, hyphens, and underscores.')
        .optional(),
      name: z.string().trim().min(2).max(255).optional(),
      venue: z.string().trim().min(2).max(255).optional(),
      category: z.string().trim().min(2).max(100).optional(),
      eventDate: z
        .string()
        .trim()
        .refine((val) => !Number.isNaN(Date.parse(val)), 'Event date must be a valid ISO date.')
        .optional(),
      totalSeats: z.number().int().min(1).max(1000000).optional(),
      ticketPricePaise: z.number().int().min(0).max(1000000000).optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided to update an event.',
    }),
  params: eventIdParamSchema,
  query: emptyQuerySchema,
  headers: adminHeadersSchema,
  cookies: z.object({}).passthrough().optional(),
});

export const deleteEventRouteSchema = z.object({
  body: emptyBodySchema,
  params: eventIdParamSchema,
  query: emptyQuerySchema,
  headers: adminHeadersSchema,
  cookies: z.object({}).passthrough().optional(),
});

export const addSeatsRouteSchema = z.object({
  body: z
    .object({
      seatsToAdd: z
        .number({ message: 'seatsToAdd is required.' })
        .int('seatsToAdd must be an integer.')
        .min(1, 'seatsToAdd must be at least 1.')
        .max(100000, 'seatsToAdd must not exceed 100,000.'),
    })
    .strict(),
  params: eventIdParamSchema,
  query: emptyQuerySchema,
  headers: adminHeadersSchema,
  cookies: z.object({}).passthrough().optional(),
});