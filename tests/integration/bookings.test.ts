import '../setup/test-env.js';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../../src/app.js';
import {
  closeTestDatabase,
  getTestConnection,
  pingTestDatabase,
  resetTestDatabase,
} from '../setup/test-db.js';

async function createAdminAndLogin() {
  const adminEmail = 'admin.bookings.test@example.com';
  const adminPassword = 'AdminPassword123!';
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const conn = await getTestConnection();
  try {
    await conn.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES (?, ?, ?, 'ADMIN')`,
      ['Booking Admin', adminEmail, passwordHash],
    );
  } finally {
    conn.release();
  }

  const loginRes = await request(app).post('/api/auth/login').send({
    email: adminEmail,
    password: adminPassword,
  });

  return loginRes.body.data.accessToken as string;
}

async function registerUser(name: string, email: string, password = 'UserPassword123!') {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password,
  });

  return {
    userId: res.body.data.user.id as number,
    accessToken: res.body.data.accessToken as string,
  };
}

async function createEventAsAdmin(
  adminToken: string,
  overrides: Partial<{
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    eventDate: string;
    totalSeats: number;
    ticketPricePaise: number;
  }> = {},
) {
  const res = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      eventCode: overrides.eventCode ?? 'BKG-EVT-01',
      name: overrides.name ?? 'Booking Test Event',
      venue: overrides.venue ?? 'Gurugram Arena',
      category: overrides.category ?? 'Conference',
      eventDate: overrides.eventDate ?? '2027-10-20T18:00:00.000Z',
      totalSeats: overrides.totalSeats ?? 50,
      ticketPricePaise: overrides.ticketPricePaise ?? 100000,
    });

  expect(res.status).toBe(201);
  return res.body.data.event as {
    id: number;
    ticket_price_paise: number;
    total_seats: number;
    available_seats: number;
  };
}

describe('Bookings Module Integration', () => {
  beforeAll(async () => {
    await pingTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await closeTestDatabase();
  });

  it('books tickets directly as CONFIRMED, snapshots price, and decrements seats', async () => {
    const adminToken = await createAdminAndLogin();
    const user = await registerUser('Buyer One', 'buyer1.bookings@example.com');
    const event = await createEventAsAdmin(adminToken, {
      eventCode: 'BKG-FLOW-01',
      totalSeats: 20,
      ticketPricePaise: 75000,
    });

    const bookRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ eventId: event.id, tickets: 3 });

    expect(bookRes.status).toBe(201);
    expect(bookRes.body.success).toBe(true);
    expect(bookRes.body.data.booking.status).toBe('CONFIRMED');
    expect(bookRes.body.data.booking.tickets).toBe(3);
    expect(Number(bookRes.body.data.booking.unit_price_paise)).toBe(75000);
    expect(Number(bookRes.body.data.booking.total_price_paise)).toBe(225000);

    const eventAfterBook = await request(app).get(`/api/events/${event.id}`);
    expect(eventAfterBook.body.data.event.available_seats).toBe(17);
  });

  it('rejects booking when requested tickets exceed available_seats with 409', async () => {
    const adminToken = await createAdminAndLogin();
    const user = await registerUser('Buyer Two', 'buyer2.bookings@example.com');
    const event = await createEventAsAdmin(adminToken, {
      eventCode: 'LOW-SEATS-01',
      totalSeats: 5,
      ticketPricePaise: 50000,
    });

    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ eventId: event.id, tickets: 6 });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('rejects booking for an event that has already started with 400', async () => {
    const adminToken = await createAdminAndLogin();
    const user = await registerUser('Buyer Three', 'buyer3.bookings@example.com');
    const pastEvent = await createEventAsAdmin(adminToken, {
      eventCode: 'PAST-BKG-01',
      eventDate: '2024-02-01T10:00:00.000Z',
      totalSeats: 30,
      ticketPricePaise: 50000,
    });

    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ eventId: pastEvent.id, tickets: 1 });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('fetches logged-in user bookings and enforces ownership on single booking lookup', async () => {
    const adminToken = await createAdminAndLogin();
    const userA = await registerUser('User A', 'usera.bookings@example.com');
    const userB = await registerUser('User B', 'userb.bookings@example.com');
    const event = await createEventAsAdmin(adminToken, {
      eventCode: 'MY-BKG-01',
      totalSeats: 40,
      ticketPricePaise: 60000,
    });

    const created = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({ eventId: event.id, tickets: 2 });

    const bookingId = created.body.data.booking.id as number;

    const myListRes = await request(app)
      .get('/api/bookings/me?page=1&limit=10')
      .set('Authorization', `Bearer ${userA.accessToken}`);

    expect(myListRes.status).toBe(200);
    expect(myListRes.body.data.bookings).toHaveLength(1);
    expect(myListRes.body.data.bookings[0].id).toBe(bookingId);
    expect(myListRes.body.data.bookings[0].tickets).toBe(2);

    const otherUserGetRes = await request(app)
      .get(`/api/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${userB.accessToken}`);

    expect(otherUserGetRes.status).toBe(403);
  });

  it('cancels a booking, restores tickets, prevents double cancellation, and blocks cancellation after event start', async () => {
    const adminToken = await createAdminAndLogin();
    const owner = await registerUser('Owner User', 'owner.bookings@example.com');
    const stranger = await registerUser('Stranger User', 'stranger.bookings@example.com');

    const upcomingEvent = await createEventAsAdmin(adminToken, {
      eventCode: 'CNCL-OK-01',
      eventDate: '2027-12-20T18:00:00.000Z',
      totalSeats: 25,
      ticketPricePaise: 80000,
    });

    const bookRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ eventId: upcomingEvent.id, tickets: 4 });

    const bookingId = bookRes.body.data.booking.id as number;

    // Another non-admin user cannot cancel
    const forbiddenCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${stranger.accessToken}`);
    expect(forbiddenCancel.status).toBe(403);

    // Owner cancels and restores 4 tickets
    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${owner.accessToken}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.booking.status).toBe('CANCELLED');

    const eventAfterCancel = await request(app).get(`/api/events/${upcomingEvent.id}`);
    expect(eventAfterCancel.body.data.event.available_seats).toBe(25);

    // Double cancellation returns 409
    const doubleCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(doubleCancel.status).toBe(409);

    // Create a booking, then move event_date into the past to test post-start cancellation block
    const soonEvent = await createEventAsAdmin(adminToken, {
      eventCode: 'CNCL-PAST-01',
      eventDate: '2027-12-25T18:00:00.000Z',
      totalSeats: 15,
      ticketPricePaise: 50000,
    });

    const pastBookingRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ eventId: soonEvent.id, tickets: 2 });

    const pastBookingId = pastBookingRes.body.data.booking.id as number;

    const conn = await getTestConnection();
    try {
      await conn.query(
        `UPDATE events SET event_date = DATE_SUB(NOW(), INTERVAL 1 HOUR) WHERE id = ?`,
        [soonEvent.id],
      );
    } finally {
      conn.release();
    }

    const lateCancelRes = await request(app)
      .post(`/api/bookings/${pastBookingId}/cancel`)
      .set('Authorization', `Bearer ${owner.accessToken}`);

    expect(lateCancelRes.status).toBe(400);
  });
});