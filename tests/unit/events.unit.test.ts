import '../setup/test-env.js';
import type { NextFunction, Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { validate } from '../../src/middleware/validate.middleware.js';
import { eventsRepository } from '../../src/modules/events/events.repository.js';
import {
  addSeatsRouteSchema,
  createEventRouteSchema,
  deleteEventRouteSchema,
  getEventByIdRouteSchema,
  getUpcomingEventsRouteSchema,
  searchEventsRouteSchema,
  updateEventRouteSchema,
} from '../../src/modules/events/events.schema.js';
import { eventsService } from '../../src/modules/events/events.service.js';
import { AppError } from '../../src/shared/errors/app-error.js';

function createMockRes() {
  return {
    locals: {} as Record<string, unknown>,
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;
}

describe('Events Module Unit Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Zod Schemas & validate() Middleware', () => {
    it('normalizes eventCode to uppercase and accepts valid createEvent payload', async () => {
      const middleware = validate(createEventRouteSchema);
      const req = {
        body: {
          eventCode: '  ncr-tech-2027  ',
          name: 'Delhi NCR Tech Summit',
          venue: 'Gurugram Convention Center',
          category: 'Technology',
          eventDate: '2027-03-15T10:00:00.000Z',
          totalSeats: 250,
          ticketPricePaise: 99900,
        },
        params: {},
        query: {},
        headers: { authorization: 'Bearer valid.jwt.token' },
        cookies: {},
      } as unknown as Request;
      const res = createMockRes();
      const next = vi.fn() as unknown as NextFunction;

      await middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(next).toHaveBeenCalledWith();
      expect(req.body).toMatchObject({
        eventCode: 'NCR-TECH-2027',
        name: 'Delhi NCR Tech Summit',
        category: 'Technology',
        totalSeats: 250,
        ticketPricePaise: 99900,
      });
    });

    it('rejects unexpected body fields with 400 AppError on createEvent', async () => {
      const middleware = validate(createEventRouteSchema);
      const req = {
        body: {
          eventCode: 'EVT01',
          name: 'Sample Event',
          venue: 'Noida Arena',
          category: 'Concert',
          eventDate: '2027-04-01T18:00:00.000Z',
          totalSeats: 100,
          ticketPricePaise: 50000,
          extraField: true,
        },
        params: {},
        query: {},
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

    it('coerces pagination query params and rejects invalid page/limit on upcoming events', async () => {
      const middleware = validate(getUpcomingEventsRouteSchema);
      const validReq = {
        body: undefined,
        params: {},
        query: { page: '2', limit: '25' },
        headers: {},
        cookies: {},
      } as unknown as Request;
      const nextValid = vi.fn() as unknown as NextFunction;

      await middleware(validReq, createMockRes(), nextValid);
      expect(nextValid).toHaveBeenCalledWith();
      expect(validReq.query).toEqual({ page: 2, limit: 25 });

      const invalidReq = {
        body: undefined,
        params: {},
        query: { page: '0', limit: '10' },
        headers: {},
        cookies: {},
      } as unknown as Request;
      const nextInvalid = vi.fn() as unknown as NextFunction;

      await middleware(invalidReq, createMockRes(), nextInvalid);
      const err = (nextInvalid as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][0];
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(400);
    });

    it('validates search query filters and transforms numeric/boolean flags', async () => {
      const middleware = validate(searchEventsRouteSchema);
      const req = {
        body: undefined,
        params: {},
        query: {
          q: 'concert',
          venue: 'Delhi',
          category: 'Music',
          eventCode: 'mus-2027',
          minPricePaise: '50000',
          maxPricePaise: '250000',
          onlyAvailable: 'true',
        },
        headers: {},
        cookies: {},
      } as unknown as Request;
      const next = vi.fn() as unknown as NextFunction;

      await middleware(req, createMockRes(), next);

      expect(next).toHaveBeenCalledWith();
      expect(req.query).toMatchObject({
        q: 'concert',
        venue: 'Delhi',
        category: 'Music',
        eventCode: 'MUS-2027',
        minPricePaise: 50000,
        maxPricePaise: 250000,
        onlyAvailable: true,
        page: 1,
        limit: 10,
      });
    });

    it('validates route param :id and update/addSeats payloads', async () => {
      for (const schema of [getEventByIdRouteSchema, deleteEventRouteSchema]) {
        const middleware = validate(schema);
        const req = {
          body: undefined,
          params: { id: '15' },
          query: {},
          headers: {},
          cookies: {},
        } as unknown as Request;
        const next = vi.fn() as unknown as NextFunction;

        await middleware(req, createMockRes(), next);
        expect(next).toHaveBeenCalledWith();
        expect(req.params).toEqual({ id: 15 });
      }

      const updateMw = validate(updateEventRouteSchema);
      const emptyUpdateReq = {
        body: {},
        params: { id: '15' },
        query: {},
        headers: {},
        cookies: {},
      } as unknown as Request;
      const nextUpdateErr = vi.fn() as unknown as NextFunction;
      await updateMw(emptyUpdateReq, createMockRes(), nextUpdateErr);
      const updateErr = (nextUpdateErr as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][0];
      expect(updateErr).toBeInstanceOf(AppError);
      expect((updateErr as AppError).statusCode).toBe(400);

      const seatsMw = validate(addSeatsRouteSchema);
      const seatsReq = {
        body: { seatsToAdd: 50 },
        params: { id: '15' },
        query: {},
        headers: {},
        cookies: {},
      } as unknown as Request;
      const nextSeats = vi.fn() as unknown as NextFunction;
      await seatsMw(seatsReq, createMockRes(), nextSeats);
      expect(nextSeats).toHaveBeenCalledWith();
      expect(seatsReq.body).toEqual({ seatsToAdd: 50 });
    });
  });

  describe('eventsService Business Rules', () => {
    it('throws 409 AppError when creating an event with a duplicate event_code', async () => {
      vi.spyOn(eventsRepository, 'findByCode').mockResolvedValueOnce({
        id: 1,
        event_code: 'DUP-CODE',
        name: 'Existing Event',
        venue: 'Delhi',
        category: 'Tech',
        event_date: new Date('2027-05-01T10:00:00.000Z'),
        ticket_price_paise: 50000,
        total_seats: 100,
        available_seats: 100,
        created_at: new Date(),
        updated_at: new Date(),
      });

      await expect(
        eventsService.createEvent({
          eventCode: 'dup-code',
          name: 'New Event',
          venue: 'Noida',
          category: 'Tech',
          eventDate: '2027-06-01T10:00:00.000Z',
          totalSeats: 80,
          ticketPricePaise: 40000,
        }),
      ).rejects.toMatchObject({
        statusCode: 409,
      });
    });

    it('throws 400 AppError when minPricePaise exceeds maxPricePaise or fromDate exceeds toDate', async () => {
      await expect(
        eventsService.searchEvents({
          minPricePaise: 150000,
          maxPricePaise: 50000,
          page: 1,
          limit: 10,
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
      });

      await expect(
        eventsService.searchEvents({
          fromDate: '2027-08-10T00:00:00.000Z',
          toDate: '2027-08-01T00:00:00.000Z',
          page: 1,
          limit: 10,
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it('throws 404 AppError when fetching a non-existent event by ID', async () => {
      vi.spyOn(eventsRepository, 'findById').mockResolvedValueOnce(null);

      await expect(eventsService.getEventById(99999)).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });
});