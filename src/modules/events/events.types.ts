export interface EventRecord {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  event_date: Date;
  ticket_price_paise: number;
  total_seats: number;
  available_seats: number;
  created_at: Date;
  updated_at: Date;
}

export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: string;
  totalSeats: number;
  ticketPricePaise: number;
}

export interface UpdateEventInput {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  eventDate?: string;
  totalSeats?: number;
  ticketPricePaise?: number;
}

export interface EventSearchFilters {
  q?: string;
  venue?: string;
  category?: string;
  eventCode?: string;
  fromDate?: string;
  toDate?: string;
  minPricePaise?: number;
  maxPricePaise?: number;
  onlyAvailable?: boolean;
  page: number;
  limit: number;
}

export interface PaginatedEventsResult {
  events: EventRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}