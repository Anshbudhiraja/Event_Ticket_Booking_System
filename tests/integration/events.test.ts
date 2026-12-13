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
  const adminEmail = 'admin.events.test@example.com';
  const adminPassword = 'AdminPassword123!';
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const conn = await getTestConnection();
  try {
    await conn.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES (?, ?, ?, 'ADMIN')`,
      ['Event Admin', adminEmail, passwordHash],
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

async function registerStandardUserAndLogin() {
  const res = await request(app).post('/api/auth/register').send({
    name: 'Regular Attendee',
    email: 'attendee.events.test@example.com',
    password: 'UserPassword123!',
  });

  return res.body.data.accessToken as string;
}

describe('Events Module Integration', () => {
  beforeAll(async () => {
    await pingTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await closeTestDatabase();
  });

  it('enforces ADMIN authorization on create, update, delete, and add-seats endpoints', async () => {
    const userToken = await registerStandardUserAndLogin();

    const payload = {
      eventCode: 'SEC-CHK-01',
      name: 'Restricted Event',
      venue: 'Delhi Auditorium',
      category: 'Conference',
      eventDate: '2027-07-10T10:00:00.000Z',
      totalSeats: 100,
      ticketPricePaise: 50000,
    };

    const unauthRes = await request(app).post('/api/events').send(payload);
    expect(unauthRes.status).toBe(401);

    const forbiddenCreate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send(payload);
    expect(forbiddenCreate.status).toBe(403);

    const forbiddenPatch = await request(app)
      .patch('/api/events/1')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Updated Name' });
    expect(forbiddenPatch.status).toBe(403);

    const forbiddenSeats = await request(app)
      .post('/api/events/1/seats')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seatsToAdd: 10 });
    expect(forbiddenSeats.status).toBe(403);

    const forbiddenDelete = await request(app)
      .delete('/api/events/1')
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenDelete.status).toBe(403);
  });

  it('creates an event as ADMIN and prevents duplicate event codes with 409', async () => {
    const adminToken = await createAdminAndLogin();

    const eventPayload = {
      eventCode: 'tech-conf-2027',
      name: 'NCR Backend & Cloud Summit',
      venue: 'Gurugram Cyber Hub',
      category: 'Technology',
      eventDate: '2027-09-20T09:30:00.000Z',
      totalSeats: 150,
      ticketPricePaise: 120000,
    };

    const createdRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventPayload);

    expect(createdRes.status).toBe(201);
    expect(createdRes.body.success).toBe(true);
    expect(createdRes.body.data.event.event_code).toBe('TECH-CONF-2027');
    expect(createdRes.body.data.event.total_seats).toBe(150);
    expect(createdRes.body.data.event.available_seats).toBe(150);

    const duplicateRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ...eventPayload,
        eventCode: 'TECH-CONF-2027',
        name: 'Duplicate Code Event',
      });

    expect(duplicateRes.status).toBe(409);
    expect(duplicateRes.body.success).toBe(false);
  });

  it('gets upcoming events and excludes past events', async () => {
    const adminToken = await createAdminAndLogin();

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'PAST-EVT-01',
        name: 'Past Meetup',
        venue: 'Rohtak Hall',
        category: 'Meetup',
        eventDate: '2024-01-10T10:00:00.000Z',
        totalSeats: 50,
        ticketPricePaise: 20000,
      });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'UP-EVT-01',
        name: 'Future Concert',
        venue: 'Noida Stadium',
        category: 'Music',
        eventDate: '2027-11-15T19:00:00.000Z',
        totalSeats: 500,
        ticketPricePaise: 250000,
      });

    const res = await request(app).get('/api/events/upcoming?page=1&limit=10');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.events).toHaveLength(1);
    expect(res.body.data.events[0].event_code).toBe('UP-EVT-01');
  });

  it('searches and filters events by keyword, venue, category, and price range', async () => {
    const adminToken = await createAdminAndLogin();

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'SRCH-01',
        name: 'TypeScript Architecture Workshop',
        venue: 'Delhi NCR Convention',
        category: 'Workshop',
        eventDate: '2027-10-05T10:00:00.000Z',
        totalSeats: 80,
        ticketPricePaise: 80000,
      });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'SRCH-02',
        name: 'Jazz Night',
        venue: 'Mumbai Lounge',
        category: 'Music',
        eventDate: '2027-10-12T20:00:00.000Z',
        totalSeats: 120,
        ticketPricePaise: 350000,
      });

    const res = await request(app).get(
      '/api/events/search?q=TypeScript&venue=Delhi&category=Workshop&minPricePaise=50000&maxPricePaise=150000&onlyAvailable=true',
    );

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.events).toHaveLength(1);
    expect(res.body.data.events[0].event_code).toBe('SRCH-01');
  });

  it('updates an event, adds seats as ADMIN, and deletes the event', async () => {
    const adminToken = await createAdminAndLogin();

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'LIFE-01',
        name: 'Initial Event Name',
        venue: 'Gurugram Hall',
        category: 'Summit',
        eventDate: '2027-12-01T15:00:00.000Z',
        totalSeats: 60,
        ticketPricePaise: 100000,
      });

    const eventId = created.body.data.event.id as number;

    const updatedRes = await request(app)
      .patch(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Updated Event Name',
        ticketPricePaise: 150000,
      });

    expect(updatedRes.status).toBe(200);
    expect(updatedRes.body.data.event.name).toBe('Updated Event Name');
    expect(Number(updatedRes.body.data.event.ticket_price_paise)).toBe(150000);

    const seatsRes = await request(app)
      .post(`/api/events/${eventId}/seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seatsToAdd: 40 });

    expect(seatsRes.status).toBe(200);
    expect(seatsRes.body.data.event.total_seats).toBe(100);
    expect(seatsRes.body.data.event.available_seats).toBe(100);

    const deletedRes = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deletedRes.status).toBe(200);

    const afterDeleteRes = await request(app).get(`/api/events/${eventId}`);
    expect(afterDeleteRes.status).toBe(404);
  });
});