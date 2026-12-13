import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../shared/errors/app-error.js';
import { successResponse } from '../../shared/utils/response.js';
import { eventsService } from './events.service.js';
import type { CreateEventInput, EventSearchFilters, UpdateEventInput } from './events.types.js';

export const eventsController = {
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        next(new AppError(401, 'Authentication required.'));
        return;
      }

      const body = req.body as CreateEventInput;
      const event = await eventsService.createEvent(body);

      successResponse(res, 201, 'Event created successfully.', { event });
    } catch (error) {
      next(error);
    }
  },

  async upcoming(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as { page: number; limit: number };
      const result = await eventsService.getUpcomingEvents(query.page, query.limit);

      successResponse(res, 200, 'Upcoming events retrieved successfully.', result);
    } catch (error) {
      next(error);
    }
  },

  async search(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters = req.query as unknown as EventSearchFilters;
      const result = await eventsService.searchEvents(filters);

      successResponse(res, 200, 'Events retrieved successfully.', result);
    } catch (error) {
      next(error);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params as unknown as { id: number };
      const event = await eventsService.getEventById(id);

      successResponse(res, 200, 'Event retrieved successfully.', { event });
    } catch (error) {
      next(error);
    }
  },

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params as unknown as { id: number };
      const body = req.body as UpdateEventInput;
      const event = await eventsService.updateEvent(id, body);

      successResponse(res, 200, 'Event updated successfully.', { event });
    } catch (error) {
      next(error);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params as unknown as { id: number };
      await eventsService.deleteEvent(id);

      successResponse(res, 200, 'Event deleted successfully.');
    } catch (error) {
      next(error);
    }
  },

  async addSeats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params as unknown as { id: number };
      const { seatsToAdd } = req.body as { seatsToAdd: number };
      const event = await eventsService.addSeats(id, seatsToAdd);

      successResponse(res, 200, 'Seats added successfully.', { event });
    } catch (error) {
      next(error);
    }
  },
};