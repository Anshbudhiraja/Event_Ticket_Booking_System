export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface BookingRecord {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  unit_price_paise: number;
  total_price_paise: number;
  status: BookingStatus;
  booked_at: Date;
  updated_at: Date;
}

export interface BookingWithEventRecord extends BookingRecord {
  event_code: string;
  event_name: string;
  venue: string;
  category: string;
  event_date: Date;
}

export interface CreateBookingInput {
  userId: number;
  eventId: number;
  tickets: number;
}

export interface CancelBookingInput {
  bookingId: number;
  userId: number;
  isAdmin?: boolean;
}

export interface PaginatedBookingsResult {
  bookings: BookingWithEventRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}