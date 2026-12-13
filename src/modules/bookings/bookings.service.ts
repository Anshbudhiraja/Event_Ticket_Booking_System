import { AppError } from '../../shared/errors/app-error.js';
import { bookingsRepository } from './bookings.repository.js';
import type {
  BookingRecord,
  BookingWithEventRecord,
  CancelBookingInput,
  CreateBookingInput,
  PaginatedBookingsResult,
} from './bookings.types.js';

export const bookingsService = {
  async createBooking(input: CreateBookingInput): Promise<BookingRecord> {
    if (!Number.isInteger(input.tickets) || input.tickets <= 0) {
      throw new AppError(400, 'Ticket count must be a positive integer.');
    }

    return bookingsRepository.createBookingWithLock(input);
  },

  async cancelBooking(input: CancelBookingInput): Promise<BookingRecord> {
    return bookingsRepository.cancelBookingWithLock(input);
  },

  async getMyBookings(
    userId: number,
    options: { status?: string; page: number; limit: number },
  ): Promise<PaginatedBookingsResult> {
    return bookingsRepository.findUserBookings(userId, options);
  },

  async getBookingById(
    bookingId: number,
    userId: number,
    isAdmin = false,
  ): Promise<BookingWithEventRecord> {
    const booking = await bookingsRepository.findByIdWithEvent(bookingId);
    if (!booking) {
      throw new AppError(404, 'Booking not found.');
    }

    if (!isAdmin && booking.user_id !== userId) {
      throw new AppError(403, 'You do not have permission to view this booking.');
    }

    return booking;
  },
};