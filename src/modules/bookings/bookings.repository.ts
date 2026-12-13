import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getConnection, query } from '../../config/database.js';
import { AppError } from '../../shared/errors/app-error.js';
import type {
  BookingRecord,
  BookingWithEventRecord,
  CancelBookingInput,
  CreateBookingInput,
  PaginatedBookingsResult,
} from './bookings.types.js';

interface BookingRow extends BookingRecord, RowDataPacket {}
interface BookingWithEventRow extends BookingWithEventRecord, RowDataPacket {}
interface CountRow extends RowDataPacket {
  total: number;
}
interface LockedEventRow extends RowDataPacket {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  event_date: Date;
  ticket_price_paise: number;
  total_seats: number;
  available_seats: number;
}

const BOOKING_COLUMNS =
  'id, user_id, event_id, tickets, unit_price_paise, total_price_paise, status, booked_at, updated_at';

const BOOKING_WITH_EVENT_COLUMNS = `
  b.id, b.user_id, b.event_id, b.tickets, b.unit_price_paise, b.total_price_paise,
  b.status, b.booked_at, b.updated_at,
  e.event_code, e.name AS event_name, e.venue, e.category, e.event_date
`;

async function findBookingByIdWithConn(
  conn: PoolConnection,
  bookingId: number,
): Promise<BookingRecord | null> {
  const [rows] = await conn.query<BookingRow[]>(
    `SELECT ${BOOKING_COLUMNS}
     FROM bookings
     WHERE id = ?
     LIMIT 1`,
    [bookingId],
  );
  return rows[0] ?? null;
}

export const bookingsRepository = {
  async findByIdForUser(
    bookingId: number,
    userId: number,
    isAdmin = false,
  ): Promise<BookingWithEventRecord | null> {
    const sql = isAdmin
      ? `SELECT ${BOOKING_WITH_EVENT_COLUMNS}
         FROM bookings b
         INNER JOIN events e ON e.id = b.event_id
         WHERE b.id = ?
         LIMIT 1`
      : `SELECT ${BOOKING_WITH_EVENT_COLUMNS}
         FROM bookings b
         INNER JOIN events e ON e.id = b.event_id
         WHERE b.id = ? AND b.user_id = ?
         LIMIT 1`;

    const params = isAdmin ? [bookingId] : [bookingId, userId];
    const [rows] = await query<BookingWithEventRow[]>(sql, params);
    return rows[0] ?? null;
  },

  async findByIdWithEvent(bookingId: number): Promise<BookingWithEventRecord | null> {
    const [rows] = await query<BookingWithEventRow[]>(
      `SELECT ${BOOKING_WITH_EVENT_COLUMNS}
       FROM bookings b
       INNER JOIN events e ON e.id = b.event_id
       WHERE b.id = ?
       LIMIT 1`,
      [bookingId],
    );
    return rows[0] ?? null;
  },

  async findUserBookings(
    userId: number,
    options: { status?: string; page: number; limit: number },
  ): Promise<PaginatedBookingsResult> {
    const conditions: string[] = ['b.user_id = ?'];
    const params: unknown[] = [userId];

    if (options.status) {
      conditions.push('b.status = ?');
      params.push(options.status);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const offset = (options.page - 1) * options.limit;

    const [countRows] = await query<CountRow[]>(
      `SELECT COUNT(*) AS total
       FROM bookings b
       ${whereClause}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);

    const [rows] = await query<BookingWithEventRow[]>(
      `SELECT ${BOOKING_WITH_EVENT_COLUMNS}
       FROM bookings b
       INNER JOIN events e ON e.id = b.event_id
       ${whereClause}
       ORDER BY b.booked_at DESC, b.id DESC
       LIMIT ? OFFSET ?`,
      [...params, options.limit, offset],
    );

    return {
      bookings: rows,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / options.limit),
      },
    };
  },

  async createBookingWithLock(input: CreateBookingInput): Promise<BookingRecord> {
    const conn = await getConnection();
    try {
      await conn.beginTransaction();

      const [eventRows] = await conn.query<LockedEventRow[]>(
        `SELECT id, event_code, name, venue, category, event_date, ticket_price_paise, total_seats, available_seats
         FROM events
         WHERE id = ?
         FOR UPDATE`,
        [input.eventId],
      );

      const event = eventRows[0];
      if (!event) {
        throw new AppError(404, 'Event not found.');
      }

      if (new Date(event.event_date).getTime() <= Date.now()) {
        throw new AppError(400, 'Cannot book tickets for an event that has already started or passed.');
      }

      if (event.available_seats < input.tickets) {
        throw new AppError(
          409,
          `Only ${event.available_seats} seat(s) available for this event.`,
        );
      }

      const [seatUpdate] = await conn.query<ResultSetHeader>(
        `UPDATE events
         SET available_seats = available_seats - ?
         WHERE id = ? AND available_seats >= ?`,
        [input.tickets, input.eventId, input.tickets],
      );

      if (seatUpdate.affectedRows === 0) {
        throw new AppError(409, 'Unable to reserve seats due to concurrent update.');
      }

      const unitPricePaise = Number(event.ticket_price_paise);
      const totalPricePaise = unitPricePaise * input.tickets;

      const [insertResult] = await conn.query<ResultSetHeader>(
        `INSERT INTO bookings
          (user_id, event_id, tickets, unit_price_paise, total_price_paise, status)
         VALUES (?, ?, ?, ?, ?, 'CONFIRMED')`,
        [
          input.userId,
          input.eventId,
          input.tickets,
          unitPricePaise,
          totalPricePaise,
        ],
      );

      const created = await findBookingByIdWithConn(conn, insertResult.insertId);
      if (!created) {
        throw new Error('Failed to load newly created booking.');
      }

      await conn.commit();
      return created;
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  },

  async cancelBookingWithLock(input: CancelBookingInput): Promise<BookingRecord> {
    const conn = await getConnection();
    try {
      await conn.beginTransaction();

      const [bookingRows] = await conn.query<BookingRow[]>(
        `SELECT ${BOOKING_COLUMNS}
         FROM bookings
         WHERE id = ?
         FOR UPDATE`,
        [input.bookingId],
      );

      const booking = bookingRows[0];
      if (!booking) {
        throw new AppError(404, 'Booking not found.');
      }

      if (!input.isAdmin && booking.user_id !== input.userId) {
        throw new AppError(403, 'You do not have permission to cancel this booking.');
      }

      if (booking.status === 'CANCELLED') {
        throw new AppError(409, 'Booking is already cancelled.');
      }

      const [eventRows] = await conn.query<LockedEventRow[]>(
        `SELECT id, event_date, total_seats, available_seats
         FROM events
         WHERE id = ?
         FOR UPDATE`,
        [booking.event_id],
      );

      const event = eventRows[0];
      if (!event) {
        throw new AppError(404, 'Associated event not found.');
      }

      if (new Date(event.event_date).getTime() <= Date.now()) {
        throw new AppError(400, 'Booking cannot be cancelled after the event has started.');
      }

      await conn.query(
        `UPDATE events
         SET available_seats = LEAST(total_seats, available_seats + ?)
         WHERE id = ?`,
        [booking.tickets, booking.event_id],
      );

      await conn.query(
        `UPDATE bookings
         SET status = 'CANCELLED'
         WHERE id = ?`,
        [booking.id],
      );

      const cancelled = await findBookingByIdWithConn(conn, booking.id);
      if (!cancelled) {
        throw new Error('Failed to load cancelled booking.');
      }

      await conn.commit();
      return cancelled;
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  },
};