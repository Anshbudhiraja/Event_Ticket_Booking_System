import '../setup/test-env.js';
import type { NextFunction, Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { validate } from '../../src/middleware/validate.middleware.js';
import { bookingsRepository } from '../../src/modules/bookings/bookings.repository.js';
import {
  cancelBookingRouteSchema,
  createBookingRouteSchema,
  getBookingByIdRouteSchema,
  getMyBookingsRouteSchema,
} from '../../src/modules/bookings/bookings.schema.js';
import { bookingsService } from '../../src/modules/bookings/bookings.service.js';
import { AppError } from '../../src/shared/errors/app-error.js';

function createMockRes() {
  return {
    locals: {} as Record<string, unknown>,
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;
}

describe('Bookings Module Unit Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Zod Schemas & validate() Middleware', () => {
    it('validates createBooking payload with tickets and rejects invalid values', async () => {
      const middleware = validate(createBookingRouteSchema);

      const validReq = {
        body: { eventId: 1, tickets: 3 },
        params: {},
        query: {},
        headers: { authorization: 'Bearer test.jwt.token' },
        cookies: {},
      } as unknown as Request;
      const nextValid = vi.fn() as unknown as NextFunction;
      await middleware(validReq, createMockRes(), nextValid);
      expect(nextValid).toHaveBeenCalledWith();
      expect(validReq.body).toEqual({ eventId: 1, tickets: 3 });

      for (const badTickets of [0, -2, 21, 1.5]) {
        const badReq = {
          body: { eventId: 1, tickets: badTickets },
          params: {},
          query: {},
          headers: {},
          cookies: {},
        } as unknown as Request;
        const nextBad = vi.fn() as unknown as NextFunction;
        await middleware(badReq, createMockRes(), nextBad);
        const err = (nextBad as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][0];
        expect(err).toBeInstanceOf(AppError);
        expect((err as AppError).statusCode).toBe(400);
      }
    });

    it('rejects unexpected body fields on createBooking with 400 AppError', async () => {
      const middleware = validate(createBookingRouteSchema);
      const req = {
        body: { eventId: 1, tickets: 2, total_price_paise: 100 },
        params: {},
        query: {},
        headers: {},
        cookies: {},
      } as unknown as Request;
      const next = vi.fn() as unknown as NextFunction;

      await middleware(req, createMockRes(), next);
      const err = (next as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][0];
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(400);
    });

    it('coerces pagination and validates status filter on getMyBookings', async () => {
      const middleware = validate(getMyBookingsRouteSchema);
      const req = {
        body: undefined,
        params: {},
        query: { status: 'CONFIRMED', page: '2', limit: '5' },
        headers: {},
        cookies: {},
      } as unknown as Request;
      const next = vi.fn() as unknown as NextFunction;

      await middleware(req, createMockRes(), next);
      expect(next).toHaveBeenCalledWith();
      expect(req.query).toEqual({ status: 'CONFIRMED', page: 2, limit: 5 });
    });

    it('validates :id param on getBookingById and cancelBooking', async () => {
      for (const schema of [getBookingByIdRouteSchema, cancelBookingRouteSchema]) {
        const middleware = validate(schema);
        const req = {
          body: undefined,
          params: { id: '9' },
          query: {},
          headers: {},
          cookies: {},
        } as unknown as Request;
        const next = vi.fn() as unknown as NextFunction;

        await middleware(req, createMockRes(), next);
        expect(next).toHaveBeenCalledWith();
        expect(req.params).toEqual({ id: 9 });
      }
    });
  });

  describe('bookingsService Rules', () => {
    it('throws 400 AppError for non-positive ticket count', async () => {
      await expect(
        bookingsService.createBooking({ userId: 1, eventId: 1, tickets: 0 }),
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it('throws 404 AppError when getBookingById finds no booking', async () => {
      vi.spyOn(bookingsRepository, 'findByIdWithEvent').mockResolvedValueOnce(null);

      await expect(bookingsService.getBookingById(999, 1, false)).rejects.toMatchObject({
        statusCode: 404,
      });
    });

    it('throws 403 AppError when non-admin user requests another user booking', async () => {
      vi.spyOn(bookingsRepository, 'findByIdWithEvent').mockResolvedValueOnce({
        id: 10,
        user_id: 2,
        event_id: 1,
        tickets: 2,
        unit_price_paise: 50000,
        total_price_paise: 100000,
        status: 'CONFIRMED',
        booked_at: new Date(),
        updated_at: new Date(),
        event_code: 'EVT-01',
        event_name: 'Test Event',
        venue: 'Arena',
        category: 'Tech',
        event_date: new Date('2027-10-20T18:00:00.000Z'),
      });

      await expect(bookingsService.getBookingById(10, 99, false)).rejects.toMatchObject({
        statusCode: 403,
      });
    });
  });
});