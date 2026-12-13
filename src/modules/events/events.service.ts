import { AppError } from '../../shared/errors/app-error.js';
import { eventsRepository } from './events.repository.js';
import type {
  CreateEventInput,
  EventRecord,
  EventSearchFilters,
  PaginatedEventsResult,
  UpdateEventInput,
} from './events.types.js';

export const eventsService = {
  async createEvent(input: CreateEventInput): Promise<EventRecord> {
    const normalizedCode = input.eventCode.trim().toUpperCase();
    const existing = await eventsRepository.findByCode(normalizedCode);
    if (existing) {
      throw new AppError(409, `An event with code '${normalizedCode}' already exists.`);
    }

    return eventsRepository.create({
      ...input,
      eventCode: normalizedCode,
    });
  },

  async getUpcomingEvents(page: number, limit: number): Promise<PaginatedEventsResult> {
    return eventsRepository.findUpcoming(page, limit);
  },

  async searchEvents(filters: EventSearchFilters): Promise<PaginatedEventsResult> {
    if (
      filters.minPricePaise !== undefined &&
      filters.maxPricePaise !== undefined &&
      filters.minPricePaise > filters.maxPricePaise
    ) {
      throw new AppError(400, 'minPricePaise cannot be greater than maxPricePaise.');
    }

    if (
      filters.fromDate !== undefined &&
      filters.toDate !== undefined &&
      new Date(filters.fromDate).getTime() > new Date(filters.toDate).getTime()
    ) {
      throw new AppError(400, 'fromDate cannot be later than toDate.');
    }

    return eventsRepository.searchAndFilter({
      ...filters,
      eventCode: filters.eventCode ? filters.eventCode.trim().toUpperCase() : undefined,
    });
  },

  async getEventById(id: number): Promise<EventRecord> {
    const event = await eventsRepository.findById(id);
    if (!event) {
      throw new AppError(404, 'Event not found.');
    }
    return event;
  },

  async updateEvent(id: number, input: UpdateEventInput): Promise<EventRecord> {
    const existing = await eventsRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'Event not found.');
    }

    const normalizedCode = input.eventCode ? input.eventCode.trim().toUpperCase() : undefined;
    if (normalizedCode && normalizedCode !== existing.event_code) {
      const codeOwner = await eventsRepository.findByCode(normalizedCode);
      if (codeOwner && codeOwner.id !== id) {
        throw new AppError(409, `An event with code '${normalizedCode}' already exists.`);
      }
    }

    return eventsRepository.updateById(id, {
      ...input,
      eventCode: normalizedCode,
    });
  },

  async deleteEvent(id: number): Promise<void> {
    await eventsRepository.deleteById(id);
  },

  async addSeats(id: number, seatsToAdd: number): Promise<EventRecord> {
    if (!Number.isInteger(seatsToAdd) || seatsToAdd <= 0) {
      throw new AppError(400, 'seatsToAdd must be a positive integer.');
    }
    return eventsRepository.addSeats(id, seatsToAdd);
  },
};