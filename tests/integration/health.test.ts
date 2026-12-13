import '../setup/test-env.js';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../../src/app.js';
import { closeTestDatabase, pingTestDatabase } from '../setup/test-db.js';

describe('Health Check & API Docs Integration', () => {
  beforeAll(async () => {
    await pingTestDatabase();
  });

  afterAll(async () => {
    await closeTestDatabase();
  });

  it('GET /health returns 200 and confirms database connectivity', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      message: 'API is running.',
      data: {
        database: 'connected',
      },
    });
    expect(typeof response.body.data.uptime).toBe('number');
    expect(typeof response.body.data.timestamp).toBe('string');
  });

  it('GET /api-docs serves Swagger UI HTML', async () => {
    const response = await request(app).get('/api-docs/');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('text/html');
    expect(response.text).toContain('Event Ticket Booking API Docs');
    expect(response.text).toContain('id="swagger-ui"');
  });

  it('GET /api-docs.json returns the OpenAPI specification for /health', async () => {
    const response = await request(app).get('/api-docs.json');

    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe('3.0.3');
    expect(response.body.paths['/health']).toBeDefined();
    expect(response.body.paths['/health'].get).toBeDefined();
  });
});
