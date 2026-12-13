import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../shared/errors/app-error.js';
import { successResponse } from '../../shared/utils/response.js';
import { bookingsService } from './bookings.service.js';

export const bookingsController = {
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        next(new AppError(401, 'Authentication required.'));
        return;
      }

      const { eventId, tickets } = req.body as { eventId: number; tickets: number };
      const booking = await bookingsService.createBooking({
        userId: req.user.sub,
        eventId,
        tickets,
      });

      successResponse(res, 201, 'Tickets booked and seats reserved.', {
        booking,
      });
    } catch (error) {
      next(error);
    }
  },

  async cancel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        next(new AppError(401, 'Authentication required.'));
        return;
      }

      const { id } = req.params as unknown as { id: number };
      const booking = await bookingsService.cancelBooking({
        bookingId: id,
        userId: req.user.sub,
        isAdmin: req.user.role === 'ADMIN',
      });

      successResponse(res, 200, 'Booking cancelled and seats restored.', {
        booking,
      });
    } catch (error) {
      next(error);
    }
  },

  async myBookings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        next(new AppError(401, 'Authentication required.'));
        return;
      }

      const query = req.query as unknown as {
        status?: 'CONFIRMED' | 'CANCELLED';
        page: number;
        limit: number;
      };

      const result = await bookingsService.getMyBookings(req.user.sub, query);
      successResponse(res, 200, 'Bookings retrieved successfully.', result);
    } catch (error) {
      next(error);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        next(new AppError(401, 'Authentication required.'));
        return;
      }

      const { id } = req.params as unknown as { id: number };
      const booking = await bookingsService.getBookingById(
        id,
        req.user.sub,
        req.user.role === 'ADMIN',
      );

      successResponse(res, 200, 'Booking retrieved successfully.', { booking });
    } catch (error) {
      next(error);
    }
  },
};