import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getConnection, query } from '../../config/database.js';
import { AppError } from '../../shared/errors/app-error.js';
import type {
  CreateEventInput,
  EventRecord,
  EventSearchFilters,
  PaginatedEventsResult,
  UpdateEventInput,
} from './events.types.js';

interface EventRow extends EventRecord, RowDataPacket {}
interface CountRow extends RowDataPacket {
  total: number;
}

const EVENT_COLUMNS =
  'id, event_code, name, venue, category, event_date, ticket_price_paise, total_seats, available_seats, created_at, updated_at';

function isDuplicateEntryError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const err = error as { code?: string; errno?: number };
  return err.code === 'ER_DUP_ENTRY' || err.errno === 1062;
}

export const eventsRepository = {
  async findById(id: number): Promise<EventRecord | null> {
    const [rows] = await query<EventRow[]>(
      `SELECT ${EVENT_COLUMNS}
       FROM events
       WHERE id = ?
       LIMIT 1`,
      [id],
    );
    return rows[0] ?? null;
  },

  async findByCode(eventCode: string): Promise<EventRecord | null> {
    const [rows] = await query<EventRow[]>(
      `SELECT ${EVENT_COLUMNS}
       FROM events
       WHERE event_code = ?
       LIMIT 1`,
      [eventCode],
    );
    return rows[0] ?? null;
  },

  async create(input: CreateEventInput): Promise<EventRecord> {
    try {
      const [result] = await query<ResultSetHeader>(
        `INSERT INTO events
          (event_code, name, venue, category, event_date, ticket_price_paise, total_seats, available_seats)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.eventCode,
          input.name,
          input.venue,
          input.category,
          new Date(input.eventDate),
          input.ticketPricePaise,
          input.totalSeats,
          input.totalSeats,
        ],
      );

      const created = await this.findById(result.insertId);
      if (!created) {
        throw new Error('Failed to load newly created event.');
      }
      return created;
    } catch (error) {
      if (isDuplicateEntryError(error)) {
        throw new AppError(409, `An event with code '${input.eventCode}' already exists.`);
      }
      throw error;
    }
  },

  async findUpcoming(page: number, limit: number): Promise<PaginatedEventsResult> {
    const offset = (page - 1) * limit;

    const [countRows] = await query<CountRow[]>(
      `SELECT COUNT(*) AS total
       FROM events
       WHERE event_date > NOW()`,
    );
    const total = Number(countRows[0]?.total ?? 0);

    const [rows] = await query<EventRow[]>(
      `SELECT ${EVENT_COLUMNS}
       FROM events
       WHERE event_date > NOW()
       ORDER BY event_date ASC, id ASC
       LIMIT ? OFFSET ?`,
      [limit, offset],
    );

    return {
      events: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  },

  async searchAndFilter(filters: EventSearchFilters): Promise<PaginatedEventsResult> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.q) {
      conditions.push('(name LIKE ? OR venue LIKE ? OR category LIKE ? OR event_code LIKE ?)');
      const pattern = `%${filters.q}%`;
      params.push(pattern, pattern, pattern, pattern);
    }

    if (filters.venue) {
      conditions.push('venue LIKE ?');
      params.push(`%${filters.venue}%`);
    }

    if (filters.category) {
      conditions.push('category LIKE ?');
      params.push(`%${filters.category}%`);
    }

    if (filters.eventCode) {
      conditions.push('event_code = ?');
      params.push(filters.eventCode);
    }

    if (filters.fromDate) {
      conditions.push('event_date >= ?');
      params.push(new Date(filters.fromDate));
    }

    if (filters.toDate) {
      conditions.push('event_date <= ?');
      params.push(new Date(filters.toDate));
    }

    if (filters.minPricePaise !== undefined) {
      conditions.push('ticket_price_paise >= ?');
      params.push(filters.minPricePaise);
    }

    if (filters.maxPricePaise !== undefined) {
      conditions.push('ticket_price_paise <= ?');
      params.push(filters.maxPricePaise);
    }

    if (filters.onlyAvailable) {
      conditions.push('available_seats > 0');
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.limit;

    const [countRows] = await query<CountRow[]>(
      `SELECT COUNT(*) AS total
       FROM events
       ${whereClause}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);

    const [rows] = await query<EventRow[]>(
      `SELECT ${EVENT_COLUMNS}
       FROM events
       ${whereClause}
       ORDER BY event_date ASC, id ASC
       LIMIT ? OFFSET ?`,
      [...params, filters.limit, offset],
    );

    return {
      events: rows,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / filters.limit),
      },
    };
  },

  async updateById(id: number, input: UpdateEventInput): Promise<EventRecord> {
    const conn = await getConnection();
    try {
      await conn.beginTransaction();

      const [existingRows] = await conn.query<EventRow[]>(
        `SELECT ${EVENT_COLUMNS}
         FROM events
         WHERE id = ?
         FOR UPDATE`,
        [id],
      );
      const existing = existingRows[0];
      if (!existing) {
        throw new AppError(404, 'Event not found.');
      }

      const nextTotalSeats = input.totalSeats ?? existing.total_seats;
      const bookedSeats = existing.total_seats - existing.available_seats;
      if (nextTotalSeats < bookedSeats) {
        throw new AppError(
          400,
          `Cannot set total seats (${nextTotalSeats}) below already booked seats (${bookedSeats}).`,
        );
      }
      const nextAvailableSeats = nextTotalSeats - bookedSeats;

      const setClauses: string[] = [];
      const values: unknown[] = [];

      if (input.eventCode !== undefined) {
        setClauses.push('event_code = ?');
        values.push(input.eventCode);
      }
      if (input.name !== undefined) {
        setClauses.push('name = ?');
        values.push(input.name);
      }
      if (input.venue !== undefined) {
        setClauses.push('venue = ?');
        values.push(input.venue);
      }
      if (input.category !== undefined) {
        setClauses.push('category = ?');
        values.push(input.category);
      }
      if (input.eventDate !== undefined) {
        setClauses.push('event_date = ?');
        values.push(new Date(input.eventDate));
      }
      if (input.totalSeats !== undefined) {
        setClauses.push('total_seats = ?', 'available_seats = ?');
        values.push(nextTotalSeats, nextAvailableSeats);
      }
      if (input.ticketPricePaise !== undefined) {
        setClauses.push('ticket_price_paise = ?');
        values.push(input.ticketPricePaise);
      }

      if (setClauses.length > 0) {
        values.push(id);
        await conn.query(
          `UPDATE events
           SET ${setClauses.join(', ')}
           WHERE id = ?`,
          values,
        );
      }

      await conn.commit();
    } catch (error) {
      await conn.rollback();
      if (isDuplicateEntryError(error)) {
        throw new AppError(409, `An event with code '${input.eventCode}' already exists.`);
      }
      throw error;
    } finally {
      conn.release();
    }

    const updated = await this.findById(id);
    if (!updated) {
      throw new AppError(404, 'Event not found.');
    }
    return updated;
  },

  async deleteById(id: number): Promise<void> {
    const [result] = await query<ResultSetHeader>(
      `DELETE FROM events WHERE id = ?`,
      [id],
    );
    if (result.affectedRows === 0) {
      throw new AppError(404, 'Event not found.');
    }
  },

  async addSeats(id: number, seatsToAdd: number): Promise<EventRecord> {
    const conn = await getConnection();
    try {
      await conn.beginTransaction();

      const [rows] = await conn.query<EventRow[]>(
        `SELECT id, total_seats, available_seats
         FROM events
         WHERE id = ?
         FOR UPDATE`,
        [id],
      );

      if (!rows[0]) {
        throw new AppError(404, 'Event not found.');
      }

      await conn.query(
        `UPDATE events
         SET total_seats = total_seats + ?,
             available_seats = available_seats + ?
         WHERE id = ?`,
        [seatsToAdd, seatsToAdd, id],
      );

      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }

    const updated = await this.findById(id);
    if (!updated) {
      throw new AppError(404, 'Event not found.');
    }
    return updated;
  },
};