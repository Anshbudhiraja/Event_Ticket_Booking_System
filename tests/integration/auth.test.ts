import '../setup/test-env.js';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../../src/app.js';
import { closeTestDatabase, pingTestDatabase, resetTestDatabase } from '../setup/test-db.js';

function getSetCookieHeaders(headerValue: unknown): string[] {
  if (Array.isArray(headerValue)) {
    return headerValue.filter((v): v is string => typeof v === 'string');
  }
  if (typeof headerValue === 'string' && headerValue.length > 0) {
    return [headerValue];
  }
  return [];
}

describe('Authentication Module Integration', () => {
  beforeAll(async () => {
    await pingTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await closeTestDatabase();
  });

  it('registers a new user with USER role, hashes password, and sets HttpOnly refresh cookie', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'user@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe('USER');
    expect(res.body.data.user.password_hash).toBeUndefined();
    expect(typeof res.body.data.accessToken).toBe('string');

    const cookies = getSetCookieHeaders(res.headers['set-cookie']);
    expect(cookies.some((c) => c.includes('refreshToken=') && c.includes('HttpOnly'))).toBe(true);
  });

  it('rejects invalid registration payload with 400 validation error', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('rejects duplicate email registration with 409', async () => {
    const payload = {
      name: 'Test User',
      email: 'dupe@example.com',
      password: 'Password123!',
    };

    await request(app).post('/api/auth/register').send(payload);
    const second = await request(app).post('/api/auth/register').send(payload);

    expect(second.status).toBe(409);
    expect(second.body.success).toBe(false);
  });

  it('rejects login with invalid credentials with 401', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Login User',
      email: 'login@example.com',
      password: 'Password123!',
    });

    const badPass = await request(app).post('/api/auth/login').send({
      email: 'login@example.com',
      password: 'WrongPassword!',
    });
    expect(badPass.status).toBe(401);

    const unknownUser = await request(app).post('/api/auth/login').send({
      email: 'missing@example.com',
      password: 'Password123!',
    });
    expect(unknownUser.status).toBe(401);
  });

  it('logs in valid user and enforces single active refresh session (latest login wins)', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Session User',
      email: 'session@example.com',
      password: 'Password123!',
    });

    const firstLogin = await request(app).post('/api/auth/login').send({
      email: 'session@example.com',
      password: 'Password123!',
    });
    expect(firstLogin.status).toBe(200);
    const firstCookie = getSetCookieHeaders(firstLogin.headers['set-cookie'])[0];
    const firstAccessToken = firstLogin.body.data.accessToken as string;

    const secondLogin = await request(app).post('/api/auth/login').send({
      email: 'session@example.com',
      password: 'Password123!',
    });
    expect(secondLogin.status).toBe(200);
    const secondCookie = getSetCookieHeaders(secondLogin.headers['set-cookie'])[0];

    // Older session was replaced by latest login
    const staleRefresh = await request(app).post('/api/auth/refresh').set('Cookie', firstCookie);
    expect(staleRefresh.status).toBe(401);

    const staleMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${firstAccessToken}`);
    expect(staleMe.status).toBe(401);

    // Latest session refreshes cleanly
    const freshRefresh = await request(app).post('/api/auth/refresh').set('Cookie', secondCookie);
    expect(freshRefresh.status).toBe(200);
    expect(typeof freshRefresh.body.data.accessToken).toBe('string');
  });

  it('accesses /api/auth/me with valid Bearer token and rejects missing/invalid tokens', async () => {
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(400);

    const badFormat = await request(app).get('/api/auth/me').set('Authorization', 'BadHeader');
    expect(badFormat.status).toBe(400);

    const invalidJwt = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(invalidJwt.status).toBe(401);

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Me User',
      email: 'me@example.com',
      password: 'Password123!',
    });

    const token = reg.body.data.accessToken as string;
    const ok = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(ok.status).toBe(200);
    expect(ok.body.data.user.email).toBe('me@example.com');
  });

  it('logs out, clears cookie, and revokes both refresh session and access token', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Logout User',
      email: 'logout@example.com',
      password: 'Password123!',
    });

    const token = reg.body.data.accessToken as string;
    const cookies = getSetCookieHeaders(reg.headers['set-cookie']);
    const logoutRes = await request(app).post('/api/auth/logout').set('Cookie', cookies);
    expect(logoutRes.status).toBe(200);

    const refreshAfterLogout = await request(app).post('/api/auth/refresh').set('Cookie', cookies);
    expect(refreshAfterLogout.status).toBe(401);

    const meAfterLogout = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meAfterLogout.status).toBe(401);
  });
});