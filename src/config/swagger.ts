import type { Application, Request, Response } from 'express';
import swaggerUi from 'swagger-ui-express';
import env from './env.js';

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Event Ticket Booking System',
    version: '1.0.0',
    description:
      'REST API documentation for the Event Ticket Booking System modular monolith (Node.js, TypeScript, Express, MySQL).',
  },
  servers: [
    {
      url: `http://localhost:${env.PORT}`,
      description: 'Local server',
    },
  ],
  tags: [
    {
      name: 'Health',
      description: 'Service health and readiness endpoints',
    },
    {
      name: 'Auth',
      description: 'Authentication, JWT access tokens, HttpOnly single-session refresh cookies, and user profile',
    },
    {
      name: 'Events',
      description: 'Public event discovery and search, plus ADMIN event lifecycle and seat management',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Access token sent in the Authorization header as "Bearer <token>"',
      },
      refreshCookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'refreshToken',
        description: 'HttpOnly cookie storing the active refresh token',
      },
    },
    schemas: {
      HealthData: {
        type: 'object',
        properties: {
          uptime: {
            type: 'number',
            example: 12.345,
            description: 'Process uptime in seconds',
          },
          timestamp: {
            type: 'string',
            format: 'date-time',
            example: '2026-12-13T02:35:00.000Z',
          },
          database: {
            type: 'string',
            example: 'connected',
          },
        },
        required: ['uptime', 'timestamp'],
      },
      HealthSuccessResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'API is running.' },
          data: {
            $ref: '#/components/schemas/HealthData',
          },
        },
        required: ['success', 'message', 'data'],
      },
      UserRole: {
        type: 'string',
        enum: ['USER', 'ADMIN'],
        example: 'USER',
      },
      SafeUser: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          name: { type: 'string', example: 'Ansh Budhiraja' },
          email: { type: 'string', format: 'email', example: 'ansh@example.com' },
          role: { $ref: '#/components/schemas/UserRole' },
          created_at: { type: 'string', format: 'date-time', example: '2026-12-13T05:00:00.000Z' },
        },
        required: ['id', 'name', 'email', 'role', 'created_at'],
      },
      RegisterRequest: {
        type: 'object',
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 120, example: 'Ansh Budhiraja' },
          email: { type: 'string', format: 'email', maxLength: 190, example: 'ansh@example.com' },
          password: { type: 'string', minLength: 8, maxLength: 128, example: 'StrongPass123!' },
        },
        required: ['name', 'email', 'password'],
      },
      LoginRequest: {
        type: 'object',
        properties: {
          email: { type: 'string', format: 'email', maxLength: 190, example: 'ansh@example.com' },
          password: { type: 'string', minLength: 1, maxLength: 128, example: 'StrongPass123!' },
        },
        required: ['email', 'password'],
      },
      AuthSessionData: {
        type: 'object',
        properties: {
          user: { $ref: '#/components/schemas/SafeUser' },
          accessToken: {
            type: 'string',
            example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
          },
        },
        required: ['user', 'accessToken'],
      },
      AuthSessionSuccessResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Login successful.' },
          data: { $ref: '#/components/schemas/AuthSessionData' },
        },
        required: ['success', 'message', 'data'],
      },
      CurrentUserSuccessResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Authenticated user retrieved.' },
          data: {
            type: 'object',
            properties: {
              user: { $ref: '#/components/schemas/SafeUser' },
            },
            required: ['user'],
          },
        },
        required: ['success', 'message', 'data'],
      },
      LogoutSuccessResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Logged out successfully.' },
        },
        required: ['success', 'message'],
      },
      EventRecord: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          event_code: { type: 'string', example: 'NCR-TECH-2027' },
          name: { type: 'string', example: 'Delhi NCR Tech Summit' },
          venue: { type: 'string', example: 'Gurugram Convention Center' },
          category: { type: 'string', example: 'Technology' },
          event_date: { type: 'string', format: 'date-time', example: '2027-03-15T10:00:00.000Z' },
          ticket_price_paise: { type: 'integer', example: 99900 },
          total_seats: { type: 'integer', example: 250 },
          available_seats: { type: 'integer', example: 250 },
          created_at: { type: 'string', format: 'date-time', example: '2026-12-13T05:00:00.000Z' },
          updated_at: { type: 'string', format: 'date-time', example: '2026-12-13T05:00:00.000Z' },
        },
        required: [
          'id',
          'event_code',
          'name',
          'venue',
          'category',
          'event_date',
          'ticket_price_paise',
          'total_seats',
          'available_seats',
          'created_at',
          'updated_at',
        ],
      },
      CreateEventRequest: {
        type: 'object',
        properties: {
          eventCode: {
            type: 'string',
            pattern: '^[A-Z0-9_-]+$',
            minLength: 2,
            maxLength: 50,
            example: 'NCR-TECH-2027',
          },
          name: { type: 'string', minLength: 2, maxLength: 255, example: 'Delhi NCR Tech Summit' },
          venue: { type: 'string', minLength: 2, maxLength: 255, example: 'Gurugram Convention Center' },
          category: { type: 'string', minLength: 2, maxLength: 100, example: 'Technology' },
          eventDate: { type: 'string', format: 'date-time', example: '2027-03-15T10:00:00.000Z' },
          totalSeats: { type: 'integer', minimum: 1, maximum: 1000000, example: 250 },
          ticketPricePaise: { type: 'integer', minimum: 0, maximum: 1000000000, example: 99900 },
        },
        required: ['eventCode', 'name', 'venue', 'category', 'eventDate', 'totalSeats', 'ticketPricePaise'],
      },
      UpdateEventRequest: {
        type: 'object',
        properties: {
          eventCode: {
            type: 'string',
            pattern: '^[A-Z0-9_-]+$',
            minLength: 2,
            maxLength: 50,
            example: 'NCR-TECH-2027-V2',
          },
          name: { type: 'string', minLength: 2, maxLength: 255, example: 'Updated Summit Title' },
          venue: { type: 'string', minLength: 2, maxLength: 255, example: 'Noida Convention Hall' },
          category: { type: 'string', minLength: 2, maxLength: 100, example: 'Conference' },
          eventDate: { type: 'string', format: 'date-time', example: '2027-04-10T10:00:00.000Z' },
          totalSeats: { type: 'integer', minimum: 1, maximum: 1000000, example: 300 },
          ticketPricePaise: { type: 'integer', minimum: 0, maximum: 1000000000, example: 129900 },
        },
      },
      AddSeatsRequest: {
        type: 'object',
        properties: {
          seatsToAdd: { type: 'integer', minimum: 1, maximum: 100000, example: 50 },
        },
        required: ['seatsToAdd'],
      },
      PaginationMeta: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 10 },
          total: { type: 'integer', example: 25 },
          totalPages: { type: 'integer', example: 3 },
        },
        required: ['page', 'limit', 'total', 'totalPages'],
      },
      PaginatedEventsData: {
        type: 'object',
        properties: {
          events: {
            type: 'array',
            items: { $ref: '#/components/schemas/EventRecord' },
          },
          pagination: { $ref: '#/components/schemas/PaginationMeta' },
        },
        required: ['events', 'pagination'],
      },
      PaginatedEventsSuccessResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Upcoming events retrieved successfully.' },
          data: { $ref: '#/components/schemas/PaginatedEventsData' },
        },
        required: ['success', 'message', 'data'],
      },
      SingleEventSuccessResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Event retrieved successfully.' },
          data: {
            type: 'object',
            properties: {
              event: { $ref: '#/components/schemas/EventRecord' },
            },
            required: ['event'],
          },
        },
        required: ['success', 'message', 'data'],
      },
      EventDeletedSuccessResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Event deleted successfully.' },
        },
        required: ['success', 'message'],
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Validation Error: body.email - Please provide a valid email address.' },
        },
        required: ['success', 'message'],
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        description:
          'Verifies that the Express API server is running and reports uptime, timestamp, and database status.',
        responses: {
          '200': {
            description: 'API is running',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/HealthSuccessResponse',
                },
              },
            },
          },
          '503': {
            description: 'Service or database check unavailable',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ErrorResponse',
                },
              },
            },
          },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user',
        description:
          'Creates a new account with role USER, returns a JWT access token, and sets an HttpOnly refreshToken cookie.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/RegisterRequest' },
            },
          },
        },
        responses: {
          '201': {
            description: 'User registered successfully',
            headers: {
              'Set-Cookie': {
                description: 'HttpOnly refreshToken cookie',
                schema: { type: 'string', example: 'refreshToken=<jwt>; HttpOnly; Path=/' },
              },
            },
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AuthSessionSuccessResponse' },
              },
            },
          },
          '400': {
            description: 'Validation error',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '409': {
            description: 'Email already exists',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Log in a user',
        description:
          'Authenticates credentials, replaces any prior refresh session for single-active-device enforcement, returns an access token, and sets an HttpOnly refreshToken cookie.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/LoginRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Login successful',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AuthSessionSuccessResponse' },
              },
            },
          },
          '400': {
            description: 'Validation error',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '401': {
            description: 'Invalid credentials',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
        },
      },
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Refresh access and refresh tokens',
        description:
          'Validates the refreshToken cookie against the active session record, rotates the session, and issues a new access token and refresh cookie.',
        security: [{ refreshCookieAuth: [] }],
        responses: {
          '200': {
            description: 'Token refreshed successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AuthSessionSuccessResponse' },
              },
            },
          },
          '400': {
            description: 'Validation error',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '401': {
            description: 'Missing, invalid, expired, or revoked refresh token',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Log out and revoke refresh session',
        description: 'Deletes the stored refresh session for the presented refreshToken cookie and clears the cookie.',
        security: [{ refreshCookieAuth: [] }],
        responses: {
          '200': {
            description: 'Logged out successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/LogoutSuccessResponse' },
              },
            },
          },
          '400': {
            description: 'Validation error',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get authenticated user profile',
        description: 'Returns the currently authenticated user profile from the Bearer access token.',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': {
            description: 'Authenticated user retrieved',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CurrentUserSuccessResponse' },
              },
            },
          },
          '400': {
            description: 'Malformed Authorization header or query/params',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '401': {
            description: 'Missing or invalid Bearer token',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '404': {
            description: 'User not found',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
        },
      },
    },
    '/api/events/upcoming': {
      get: {
        tags: ['Events'],
        summary: 'Get upcoming events',
        description: 'Returns paginated events scheduled after the current time, ordered chronologically.',
        parameters: [
          {
            name: 'page',
            in: 'query',
            required: false,
            schema: { type: 'integer', minimum: 1, default: 1, example: 1 },
          },
          {
            name: 'limit',
            in: 'query',
            required: false,
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 10, example: 10 },
          },
        ],
        responses: {
          '200': {
            description: 'Upcoming events retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PaginatedEventsSuccessResponse' },
              },
            },
          },
          '400': {
            description: 'Invalid query parameters',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
        },
      },
    },
    '/api/events/search': {
      get: {
        tags: ['Events'],
        summary: 'Search and filter events',
        description:
          'Filters events by search keyword (q), venue, category, eventCode, date range, ticket price range in paise, and seat availability.',
        parameters: [
          { name: 'q', in: 'query', required: false, schema: { type: 'string', maxLength: 255, example: 'Summit' } },
          { name: 'venue', in: 'query', required: false, schema: { type: 'string', maxLength: 255, example: 'Gurugram' } },
          { name: 'category', in: 'query', required: false, schema: { type: 'string', maxLength: 100, example: 'Technology' } },
          { name: 'eventCode', in: 'query', required: false, schema: { type: 'string', maxLength: 50, example: 'NCR-TECH-2027' } },
          { name: 'fromDate', in: 'query', required: false, schema: { type: 'string', format: 'date-time', example: '2027-01-01T00:00:00.000Z' } },
          { name: 'toDate', in: 'query', required: false, schema: { type: 'string', format: 'date-time', example: '2027-12-31T23:59:59.000Z' } },
          { name: 'minPricePaise', in: 'query', required: false, schema: { type: 'integer', minimum: 0, example: 10000 } },
          { name: 'maxPricePaise', in: 'query', required: false, schema: { type: 'integer', minimum: 0, example: 500000 } },
          { name: 'onlyAvailable', in: 'query', required: false, schema: { type: 'string', enum: ['true', 'false'], example: 'true' } },
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', minimum: 1, default: 1, example: 1 } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 100, default: 10, example: 10 } },
        ],
        responses: {
          '200': {
            description: 'Events retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PaginatedEventsSuccessResponse' },
              },
            },
          },
          '400': {
            description: 'Invalid query parameters or filter range',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
        },
      },
    },
    '/api/events/{id}': {
      get: {
        tags: ['Events'],
        summary: 'Get event by ID',
        description: 'Retrieves a single event by its numeric ID.',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'integer', minimum: 1, example: 1 },
          },
        ],
        responses: {
          '200': {
            description: 'Event retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SingleEventSuccessResponse' },
              },
            },
          },
          '400': {
            description: 'Invalid event ID',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '404': {
            description: 'Event not found',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
        },
      },
      patch: {
        tags: ['Events'],
        summary: 'Partially update an event (ADMIN)',
        description: 'Updates one or more fields of an existing event. Requires ADMIN role.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'integer', minimum: 1, example: 1 },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpdateEventRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Event updated successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SingleEventSuccessResponse' },
              },
            },
          },
          '400': {
            description: 'Validation error or seat count below booked seats',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '401': {
            description: 'Authentication required',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '403': {
            description: 'ADMIN role required',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '404': {
            description: 'Event not found',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '409': {
            description: 'Duplicate eventCode',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
        },
      },
      put: {
        tags: ['Events'],
        summary: 'Replace/update an event (ADMIN)',
        description: 'Updates fields of an existing event via PUT. Requires ADMIN role.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'integer', minimum: 1, example: 1 },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpdateEventRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Event updated successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SingleEventSuccessResponse' },
              },
            },
          },
          '400': {
            description: 'Validation error',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '401': {
            description: 'Authentication required',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '403': {
            description: 'ADMIN role required',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '404': {
            description: 'Event not found',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '409': {
            description: 'Duplicate eventCode',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
        },
      },
      delete: {
        tags: ['Events'],
        summary: 'Delete an event (ADMIN)',
        description: 'Deletes an event by ID. Requires ADMIN role.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'integer', minimum: 1, example: 1 },
          },
        ],
        responses: {
          '200': {
            description: 'Event deleted successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/EventDeletedSuccessResponse' },
              },
            },
          },
          '400': {
            description: 'Invalid event ID',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '401': {
            description: 'Authentication required',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '403': {
            description: 'ADMIN role required',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '404': {
            description: 'Event not found',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
        },
      },
    },
    '/api/events': {
      post: {
        tags: ['Events'],
        summary: 'Create an event (ADMIN)',
        description:
          'Creates a new event with unique eventCode and sets available_seats equal to totalSeats. Requires ADMIN role.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateEventRequest' },
            },
          },
        },
        responses: {
          '201': {
            description: 'Event created successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SingleEventSuccessResponse' },
              },
            },
          },
          '400': {
            description: 'Validation error',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '401': {
            description: 'Authentication required',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '403': {
            description: 'ADMIN role required',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '409': {
            description: 'Duplicate eventCode',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
        },
      },
    },
    '/api/events/{id}/seats': {
      post: {
        tags: ['Events'],
        summary: 'Add seats to an event (ADMIN)',
        description: 'Increments total_seats and available_seats by seatsToAdd inside a transaction. Requires ADMIN role.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'integer', minimum: 1, example: 1 },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/AddSeatsRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Seats added successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SingleEventSuccessResponse' },
              },
            },
          },
          '400': {
            description: 'Validation error',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '401': {
            description: 'Authentication required',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '403': {
            description: 'ADMIN role required',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
          '404': {
            description: 'Event not found',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
        },
      },
    },
  },
} as const;

export const setupSwagger = (app: Application): void => {
  app.get('/api-docs.json', (_req: Request, res: Response) => {
    res.status(200).json(openApiSpec);
  });

  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(openApiSpec, {
      customSiteTitle: 'Event Ticket Booking API Docs',
    }),
  );
};