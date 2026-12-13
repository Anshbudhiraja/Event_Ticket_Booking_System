import type { Application, Request, Response } from 'express';
import swaggerUi from 'swagger-ui-express';
import env from './env.js';

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Event Ticket Booking System',
    version: '1.0.0',
    description:
      'REST API documentation for the Event Ticket Booking System modular monolith (Node.js, TypeScript, Express, MySQL). All routes enforce strict Zod validation across body, params, query, headers, and cookies.',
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
      description: 'Service health and database connectivity check',
    },
    {
      name: 'Auth',
      description:
        'User registration, login, single-active-device refresh session rotation via HttpOnly cookie, logout, and profile retrieval',
    },
    {
      name: 'Events',
      description:
        'Public upcoming/search/detail event endpoints and ADMIN event CRUD + transactional seat additions',
    },
    {
      name: 'Bookings',
      description:
        'Authenticated single-step ticket booking with FOR UPDATE seat locking, price snapshotting, user booking history, and transactional cancellation',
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
          database: {
            type: 'string',
            enum: ['connected'],
            example: 'connected',
            description: 'MySQL pool ping status',
          },
          timestamp: {
            type: 'string',
            format: 'date-time',
            example: '2026-12-13T12:04:24.945Z',
          },
        },
        required: ['uptime', 'database', 'timestamp'],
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
          created_at: {
            type: 'string',
            format: 'date-time',
            example: '2026-12-13T05:00:00.000Z',
          },
        },
        required: ['id', 'name', 'email', 'role', 'created_at'],
      },
      RegisterRequest: {
        type: 'object',
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 120, example: 'Ansh Budhiraja' },
          email: {
            type: 'string',
            format: 'email',
            maxLength: 190,
            description: 'Trimmed and lowercased on validation',
            example: 'ansh@example.com',
          },
          password: {
            type: 'string',
            minLength: 8,
            maxLength: 128,
            description: 'Hashed with bcrypt (12 rounds)',
            example: 'StrongPass123!',
          },
        },
        required: ['name', 'email', 'password'],
      },
      LoginRequest: {
        type: 'object',
        properties: {
          email: {
            type: 'string',
            format: 'email',
            maxLength: 190,
            description: 'Trimmed and lowercased on validation',
            example: 'ansh@example.com',
          },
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
          event_date: {
            type: 'string',
            format: 'date-time',
            example: '2027-03-15T10:00:00.000Z',
          },
          ticket_price_paise: { type: 'integer', example: 99900 },
          total_seats: { type: 'integer', example: 250 },
          available_seats: { type: 'integer', example: 250 },
          created_at: {
            type: 'string',
            format: 'date-time',
            example: '2026-12-13T05:00:00.000Z',
          },
          updated_at: {
            type: 'string',
            format: 'date-time',
            example: '2026-12-13T05:00:00.000Z',
          },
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
            description: 'Trimmed and uppercased on validation; unique across events',
            example: 'NCR-TECH-2027',
          },
          name: {
            type: 'string',
            minLength: 2,
            maxLength: 255,
            example: 'Delhi NCR Tech Summit',
          },
          venue: {
            type: 'string',
            minLength: 2,
            maxLength: 255,
            example: 'Gurugram Convention Center',
          },
          category: { type: 'string', minLength: 2, maxLength: 100, example: 'Technology' },
          eventDate: {
            type: 'string',
            description: 'Any date string parseable by Date.parse()',
            example: '2027-03-15T10:00:00.000Z',
          },
          totalSeats: { type: 'integer', minimum: 1, maximum: 1000000, example: 250 },
          ticketPricePaise: {
            type: 'integer',
            minimum: 0,
            maximum: 1000000000,
            example: 99900,
          },
        },
        required: [
          'eventCode',
          'name',
          'venue',
          'category',
          'eventDate',
          'totalSeats',
          'ticketPricePaise',
        ],
      },
      UpdateEventRequest: {
        type: 'object',
        description: 'At least one field must be provided. Updating totalSeats recomputes available_seats relative to already booked seats.',
        properties: {
          eventCode: {
            type: 'string',
            pattern: '^[A-Z0-9_-]+$',
            minLength: 2,
            maxLength: 50,
            example: 'NCR-TECH-2027-V2',
          },
          name: {
            type: 'string',
            minLength: 2,
            maxLength: 255,
            example: 'Updated Summit Title',
          },
          venue: {
            type: 'string',
            minLength: 2,
            maxLength: 255,
            example: 'Noida Convention Hall',
          },
          category: { type: 'string', minLength: 2, maxLength: 100, example: 'Conference' },
          eventDate: {
            type: 'string',
            description: 'Any date string parseable by Date.parse()',
            example: '2027-04-10T10:00:00.000Z',
          },
          totalSeats: { type: 'integer', minimum: 1, maximum: 1000000, example: 300 },
          ticketPricePaise: {
            type: 'integer',
            minimum: 0,
            maximum: 1000000000,
            example: 129900,
          },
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
      BookingStatus: {
        type: 'string',
        enum: ['CONFIRMED', 'CANCELLED'],
        example: 'CONFIRMED',
      },
      BookingRecord: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          user_id: { type: 'integer', example: 2 },
          event_id: { type: 'integer', example: 1 },
          tickets: { type: 'integer', example: 3 },
          unit_price_paise: { type: 'integer', example: 99900 },
          total_price_paise: { type: 'integer', example: 299700 },
          status: { $ref: '#/components/schemas/BookingStatus' },
          booked_at: {
            type: 'string',
            format: 'date-time',
            example: '2026-12-13T05:10:00.000Z',
          },
          updated_at: {
            type: 'string',
            format: 'date-time',
            example: '2026-12-13T05:10:00.000Z',
          },
        },
        required: [
          'id',
          'user_id',
          'event_id',
          'tickets',
          'unit_price_paise',
          'total_price_paise',
          'status',
          'booked_at',
          'updated_at',
        ],
      },
      BookingWithEventRecord: {
        allOf: [
          { $ref: '#/components/schemas/BookingRecord' },
          {
            type: 'object',
            properties: {
              event_code: { type: 'string', example: 'NCR-TECH-2027' },
              event_name: { type: 'string', example: 'Delhi NCR Tech Summit' },
              venue: { type: 'string', example: 'Gurugram Convention Center' },
              category: { type: 'string', example: 'Technology' },
              event_date: {
                type: 'string',
                format: 'date-time',
                example: '2027-03-15T10:00:00.000Z',
              },
            },
            required: ['event_code', 'event_name', 'venue', 'category', 'event_date'],
          },
        ],
      },
      CreateBookingRequest: {
        type: 'object',
        properties: {
          eventId: { type: 'integer', minimum: 1, example: 1 },
          tickets: { type: 'integer', minimum: 1, maximum: 20, example: 3 },
        },
        required: ['eventId', 'tickets'],
      },
      SingleBookingSuccessResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Tickets booked and seats reserved.' },
          data: {
            type: 'object',
            properties: {
              booking: { $ref: '#/components/schemas/BookingRecord' },
            },
            required: ['booking'],
          },
        },
        required: ['success', 'message', 'data'],
      },
      SingleBookingWithEventSuccessResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Booking retrieved successfully.' },
          data: {
            type: 'object',
            properties: {
              booking: { $ref: '#/components/schemas/BookingWithEventRecord' },
            },
            required: ['booking'],
          },
        },
        required: ['success', 'message', 'data'],
      },
      PaginatedBookingsData: {
        type: 'object',
        properties: {
          bookings: {
            type: 'array',
            items: { $ref: '#/components/schemas/BookingWithEventRecord' },
          },
          pagination: { $ref: '#/components/schemas/PaginationMeta' },
        },
        required: ['bookings', 'pagination'],
      },
      PaginatedBookingsSuccessResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Bookings retrieved successfully.' },
          data: { $ref: '#/components/schemas/PaginatedBookingsData' },
        },
        required: ['success', 'message', 'data'],
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: {
            type: 'string',
            example: 'Validation Error: body.email - Please provide a valid email address.',
          },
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
          'Acquires a MySQL pool connection, runs connection.ping(), releases the connection, and returns process uptime, database status, and ISO timestamp (or 503 if ping fails).',
        responses: {
          '200': {
            description: 'API is running and database ping succeeded',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/HealthSuccessResponse',
                },
              },
            },
          },
          '503': {
            description: 'Database health check failed',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ErrorResponse',
                },
                example: {
                  success: false,
                  message: 'Database health check failed',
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
          'Validates request body (strict), checks duplicate email, hashes password with bcrypt (12 rounds), creates a USER record, replaces any prior refresh session, sets an HttpOnly refreshToken cookie, and returns user + accessToken.',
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
                schema: {
                  type: 'string',
                  example: 'refreshToken=<jwt>; HttpOnly; SameSite=Lax; Path=/',
                },
              },
            },
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AuthSessionSuccessResponse' },
              },
            },
          },
          '400': {
            description: 'Validation error (invalid/extra body fields or unexpected params/query)',
            content: {
              'application/json': { 
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Validation Error: body.email - Please provide a valid email address.',
                } 
              },
            },
          },
          '409': {
            description: 'An account with this email already exists',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'An account with this email already exists.',
                },
              },
            },
          },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Log in a user',
        description:
          'Verifies email and password, replaces any existing refresh session for single-active-device enforcement, sets an HttpOnly refreshToken cookie, and returns user + accessToken.',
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
            headers: {
              'Set-Cookie': {
                description: 'HttpOnly refreshToken cookie',
                schema: {
                  type: 'string',
                  example: 'refreshToken=<jwt>; HttpOnly; SameSite=Lax; Path=/',
                },
              },
            },
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AuthSessionSuccessResponse' },
                example: {
                  success: true,
                  message: 'Login successful.',
                  data: {
                    user: {
                      id: 1,
                      name: 'Ansh Budhiraja',
                      email: 'ansh@example.com',
                      role: 'USER',
                      created_at: '2026-12-13T05:00:00.000Z',
                    },
                    accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
                  },
                },
              },
            },
          },
          '400': {
            description: 'Validation error (invalid/extra body fields or unexpected params/query)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Validation Error: body.email - Please provide a valid email address.',
                },
              },
            },
          },
          '401': {
            description: 'Invalid email or password',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Invalid email or password.',
                },
              },
            },
          },
        },
      },
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Refresh access and refresh tokens',
        description:
          'Reads refreshToken from the HttpOnly cookie, verifies JWT signature and SHA-256 session hash in refresh_sessions, checks expiration and user existence, rotates the session, sets a new refreshToken cookie, and returns a new accessToken.',
        security: [{ refreshCookieAuth: [] }],
        responses: {
          '200': {
            description: 'Token refreshed successfully',
            headers: {
              'Set-Cookie': {
                description: 'Rotated HttpOnly refreshToken cookie',
                schema: {
                  type: 'string',
                  example: 'refreshToken=<jwt>; HttpOnly; SameSite=Lax; Path=/',
                },
              },
            },
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AuthSessionSuccessResponse' },
                example: {
                  success: true,
                  message: 'Token refreshed successfully.',
                  data: {
                    user: {
                      id: 1,
                      name: 'Ansh Budhiraja',
                      email: 'ansh@example.com',
                      role: 'USER',
                      created_at: '2026-12-13T05:00:00.000Z',
                    },
                    accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
                  },
                },
              },
            },
          },
          '400': {
            description: 'Validation error on body, params, query, or cookies',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Validation Error: cookies.refreshToken - Invalid input',
                },
              },
            },
          },
          '401': {
            description: 'Refresh token missing, invalid, expired, revoked, or user no longer exists',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Refresh token is missing.',
                },
              },
            },
          },
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Log out and revoke refresh session',
        description:
          'Deletes the matching refresh session by SHA-256 token hash if present in the refreshToken cookie and clears the refreshToken cookie.',
        security: [{ refreshCookieAuth: [] }],
        responses: {
          '200': {
            description: 'Logged out successfully',
            headers: {
              'Set-Cookie': {
                description: 'Cleared refreshToken cookie',
                schema: {
                  type: 'string',
                  example: 'refreshToken=; HttpOnly; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/',
                },
              },
            },
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/LogoutSuccessResponse' },
                example: {
                  success: true,
                  message: 'Logged out successfully.',
                },
              },
            },
          },
          '400': {
            description: 'Validation error on body, params, query, or cookies',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Validation Error: body - Unrecognized key(s) in object',
                },
              },
            },
          },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get authenticated user profile',
        description:
          'Validates Bearer Authorization header format in validate middleware, verifies the access token in authenticate middleware, and returns the current user from the database.',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': {
            description: 'Authenticated user retrieved',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CurrentUserSuccessResponse' },
                example: {
                  success: true,
                  message: 'Authenticated user retrieved.',
                  data: {
                    user: {
                      id: 1,
                      name: 'Ansh Budhiraja',
                      email: 'ansh@example.com',
                      role: 'USER',
                      created_at: '2026-12-13T05:00:00.000Z',
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Missing or malformed Authorization header or invalid request params/query/body',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message:
                    'Validation Error: headers.authorization - Authorization header must follow "Bearer <token>" format.',
                },
              },
            },
          },
          '401': {
            description: 'Invalid, empty, or expired Bearer access token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Invalid or expired access token.',
                },
              },
            },
          },
          '404': {
            description: 'User not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'User not found.',
                },
              },
            },
          },
        },
      },
    },
    '/api/events/upcoming': {
      get: {
        tags: ['Events'],
        summary: 'Get upcoming events',
        description:
          'Returns paginated events where event_date > NOW(), ordered by event_date ASC, id ASC.',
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
                example: {
                  success: true,
                  message: 'Upcoming events retrieved successfully.',
                  data: {
                    events: [
                      {
                        id: 1,
                        event_code: 'NCR-TECH-2027',
                        name: 'Delhi NCR Tech Summit',
                        venue: 'Gurugram Convention Center',
                        category: 'Technology',
                        event_date: '2027-03-15T10:00:00.000Z',
                        ticket_price_paise: 99900,
                        total_seats: 250,
                        available_seats: 250,
                        created_at: '2026-12-13T05:00:00.000Z',
                        updated_at: '2026-12-13T05:00:00.000Z',
                      },
                    ],
                    pagination: {
                      page: 1,
                      limit: 10,
                      total: 1,
                      totalPages: 1,
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Invalid query parameters or unexpected body/params',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Validation Error: query.page - Page must be at least 1.',
                },
              },
            },
          },
        },
      },
    },
    '/api/events/search': {
      get: {
        tags: ['Events'],
        summary: 'Search and filter events',
        description:
          'Filters events by keyword (q across name, venue, category, event_code), venue, category, exact eventCode (uppercased), date range (fromDate <= toDate), ticket price range in paise (minPricePaise <= maxPricePaise), and seat availability (onlyAvailable=true -> available_seats > 0), ordered by event_date ASC, id ASC.',
        parameters: [
          {
            name: 'q',
            in: 'query',
            required: false,
            schema: { type: 'string', minLength: 1, maxLength: 255, example: 'Summit' },
          },
          {
            name: 'venue',
            in: 'query',
            required: false,
            schema: { type: 'string', minLength: 1, maxLength: 255, example: 'Gurugram' },
          },
          {
            name: 'category',
            in: 'query',
            required: false,
            schema: { type: 'string', minLength: 1, maxLength: 100, example: 'Technology' },
          },
          {
            name: 'eventCode',
            in: 'query',
            required: false,
            description: 'Trimmed and uppercased on validation',
            schema: { type: 'string', minLength: 1, maxLength: 50, example: 'NCR-TECH-2027' },
          },
          {
            name: 'fromDate',
            in: 'query',
            required: false,
            description: 'Any date string parseable by Date.parse(); must be <= toDate',
            schema: { type: 'string', example: '2027-01-01T00:00:00.000Z' },
          },
          {
            name: 'toDate',
            in: 'query',
            required: false,
            description: 'Any date string parseable by Date.parse(); must be >= fromDate',
            schema: { type: 'string', example: '2027-12-31T23:59:59.000Z' },
          },
          {
            name: 'minPricePaise',
            in: 'query',
            required: false,
            description: 'Non-negative integer; must be <= maxPricePaise',
            schema: { type: 'integer', minimum: 0, example: 10000 },
          },
          {
            name: 'maxPricePaise',
            in: 'query',
            required: false,
            description: 'Non-negative integer; must be >= minPricePaise',
            schema: { type: 'integer', minimum: 0, example: 500000 },
          },
          {
            name: 'onlyAvailable',
            in: 'query',
            required: false,
            description: 'Transformed to boolean ("true" -> true, "false" -> false)',
            schema: { type: 'string', enum: ['true', 'false'], example: 'true' },
          },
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
            description: 'Events retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PaginatedEventsSuccessResponse' },
                example: {
                  success: true,
                  message: 'Events retrieved successfully.',
                  data: {
                    events: [
                      {
                        id: 1,
                        event_code: 'NCR-TECH-2027',
                        name: 'Delhi NCR Tech Summit',
                        venue: 'Gurugram Convention Center',
                        category: 'Technology',
                        event_date: '2027-03-15T10:00:00.000Z',
                        ticket_price_paise: 99900,
                        total_seats: 250,
                        available_seats: 250,
                        created_at: '2026-12-13T05:00:00.000Z',
                        updated_at: '2026-12-13T05:00:00.000Z',
                      },
                    ],
                    pagination: {
                      page: 1,
                      limit: 10,
                      total: 1,
                      totalPages: 1,
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Invalid query parameters or inverted price/date range',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'minPricePaise cannot be greater than maxPricePaise.',
                },
              },
            },
          },
        },
      },
    },
    '/api/events/{id}': {
      get: {
        tags: ['Events'],
        summary: 'Get event by ID',
        description: 'Retrieves a single event by its positive integer ID.',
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
                example: {
                  success: true,
                  message: 'Event retrieved successfully.',
                  data: {
                    event: {
                      id: 1,
                      event_code: 'NCR-TECH-2027',
                      name: 'Delhi NCR Tech Summit',
                      venue: 'Gurugram Convention Center',
                      category: 'Technology',
                      event_date: '2027-03-15T10:00:00.000Z',
                      ticket_price_paise: 99900,
                      total_seats: 250,
                      available_seats: 250,
                      created_at: '2026-12-13T05:00:00.000Z',
                      updated_at: '2026-12-13T05:00:00.000Z',
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Invalid event ID or unexpected body/query',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Validation Error: params.id - Event ID must be a positive integer.',
                },
              },
            },
          },
          '404': {
            description: 'Event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Event not found.',
                },
              },
            },
          },
        },
      },
      patch: {
        tags: ['Events'],
        summary: 'Partially update an event (ADMIN)',
        description:
          'Locks event row inside a transaction, validates eventCode uniqueness and totalSeats >= booked seats, recomputes available_seats when totalSeats is updated, and returns the updated event. Requires ADMIN role.',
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
                example: {
                  success: true,
                  message: 'Event updated successfully.',
                  data: {
                    event: {
                      id: 1,
                      event_code: 'NCR-TECH-2027-V2',
                      name: 'Updated Summit Title',
                      venue: 'Noida Convention Hall',
                      category: 'Conference',
                      event_date: '2027-04-10T10:00:00.000Z',
                      ticket_price_paise: 129900,
                      total_seats: 300,
                      available_seats: 300,
                      created_at: '2026-12-13T05:00:00.000Z',
                      updated_at: '2026-12-13T05:05:00.000Z',
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Validation error, empty update payload, or totalSeats below already booked seats',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'At least one field must be provided to update an event.',
                },
              },
            },
          },
          '401': {
            description: 'Authentication required or invalid/expired token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Authentication required. Please provide a Bearer token.',
                },
              },
            },
          },
          '403': {
            description: 'ADMIN role required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'You do not have permission to perform this action.',
                },
              },
            },
          },
          '404': {
            description: 'Event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Event not found.',
                },
              },
            },
          },
          '409': {
            description: 'Duplicate eventCode',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: "An event with code 'NCR-TECH-2027-V2' already exists.",
                },
              },
            },
          },
        },
      },
      put: {
        tags: ['Events'],
        summary: 'Replace/update an event (ADMIN)',
        description:
          'Uses updateEventRouteSchema and eventsController.update to update an existing event inside a transaction. Requires ADMIN role.',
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
                example: {
                  success: true,
                  message: 'Event updated successfully.',
                  data: {
                    event: {
                      id: 1,
                      event_code: 'NCR-TECH-2027-V2',
                      name: 'Updated Summit Title',
                      venue: 'Noida Convention Hall',
                      category: 'Conference',
                      event_date: '2027-04-10T10:00:00.000Z',
                      ticket_price_paise: 129900,
                      total_seats: 300,
                      available_seats: 300,
                      created_at: '2026-12-13T05:00:00.000Z',
                      updated_at: '2026-12-13T05:05:00.000Z',
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Validation error, empty update payload, or totalSeats below already booked seats',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'At least one field must be provided to update an event.',
                },
              },
            },
          },
          '401': {
            description: 'Authentication required or invalid/expired token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Authentication required. Please provide a Bearer token.',
                },
              },
            },
          },
          '403': {
            description: 'ADMIN role required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'You do not have permission to perform this action.',
                },
              },
            },
          },
          '404': {
            description: 'Event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Event not found.',
                },
              },
            },
          },
          '409': {
            description: 'Duplicate eventCode',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: "An event with code 'NCR-TECH-2027-V2' already exists.",
                },
              },
            },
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
                example: {
                  success: true,
                  message: 'Event deleted successfully.',
                },
              },
            },
          },
          '400': {
            description: 'Invalid event ID or unexpected body/query',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Validation Error: params.id - Event ID must be a positive integer.',
                },
              },
            },
          },
          '401': {
            description: 'Authentication required or invalid/expired token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Authentication required. Please provide a Bearer token.',
                },
              },
            },
          },
          '403': {
            description: 'ADMIN role required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'You do not have permission to perform this action.',
                },
              },
            },
          },
          '404': {
            description: 'Event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Event not found.',
                },
              },
            },
          },
        },
      },
    },
    '/api/events': {
      post: {
        tags: ['Events'],
        summary: 'Create an event (ADMIN)',
        description:
          'Creates a new event with uppercased unique eventCode and sets available_seats equal to totalSeats. Requires ADMIN role.',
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
                example: {
                  success: true,
                  message: 'Event created successfully.',
                  data: {
                    event: {
                      id: 1,
                      event_code: 'NCR-TECH-2027',
                      name: 'Delhi NCR Tech Summit',
                      venue: 'Gurugram Convention Center',
                      category: 'Technology',
                      event_date: '2027-03-15T10:00:00.000Z',
                      ticket_price_paise: 99900,
                      total_seats: 250,
                      available_seats: 250,
                      created_at: '2026-12-13T05:00:00.000Z',
                      updated_at: '2026-12-13T05:00:00.000Z',
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Validation error',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Validation Error: body.totalSeats - Total seats must be at least 1.',
                },
              },
            },
          },
          '401': {
            description: 'Authentication required or invalid/expired token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Authentication required. Please provide a Bearer token.',
                },
              },
            },
          },
          '403': {
            description: 'ADMIN role required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'You do not have permission to perform this action.',
                },
              },
            },
          },
          '409': {
            description: 'Duplicate eventCode',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: "An event with code 'NCR-TECH-2027' already exists.",
                },
              },
            },
          },
        },
      },
    },
    '/api/events/{id}/seats': {
      post: {
        tags: ['Events'],
        summary: 'Add seats to an event (ADMIN)',
        description:
          'Locks event row inside a transaction and increments total_seats and available_seats by seatsToAdd. Requires ADMIN role.',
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
                example: {
                  success: true,
                  message: 'Seats added successfully.',
                  data: {
                    event: {
                      id: 1,
                      event_code: 'NCR-TECH-2027',
                      name: 'Delhi NCR Tech Summit',
                      venue: 'Gurugram Convention Center',
                      category: 'Technology',
                      event_date: '2027-03-15T10:00:00.000Z',
                      ticket_price_paise: 99900,
                      total_seats: 300,
                      available_seats: 300,
                      created_at: '2026-12-13T05:00:00.000Z',
                      updated_at: '2026-12-13T05:06:00.000Z',
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Validation error',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Validation Error: body.seatsToAdd - seatsToAdd must be at least 1.',
                },
              },
            },
          },
          '401': {
            description: 'Authentication required or invalid/expired token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Authentication required. Please provide a Bearer token.',
                },
              },
            },
          },
          '403': {
            description: 'ADMIN role required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'You do not have permission to perform this action.',
                },
              },
            },
          },
          '404': {
            description: 'Event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Event not found.',
                },
              },
            },
          },
        },
      },
    },
    '/api/bookings': {
      post: {
        tags: ['Bookings'],
        summary: 'Book and confirm tickets for an event',
        description:
          'Single-step direct booking: locks the event row with FOR UPDATE inside a transaction, verifies event_date > NOW() and available_seats >= tickets, decrements available_seats, snapshots unit_price_paise and total_price_paise, and inserts a CONFIRMED booking immediately.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateBookingRequest' },
            },
          },
        },
        responses: {
          '201': {
            description: 'Tickets booked and confirmed',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SingleBookingSuccessResponse' },
                example: {
                  success: true,
                  message: 'Tickets booked and seats reserved.',
                  data: {
                    booking: {
                      id: 1,
                      user_id: 2,
                      event_id: 1,
                      tickets: 3,
                      unit_price_paise: 99900,
                      total_price_paise: 299700,
                      status: 'CONFIRMED',
                      booked_at: '2026-12-13T05:10:00.000Z',
                      updated_at: '2026-12-13T05:10:00.000Z',
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Validation error or event has already started/passed',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message:
                    'Cannot book tickets for an event that has already started or passed.',
                },
              },
            },
          },
          '401': {
            description: 'Authentication required, invalid/expired token, or revoked session',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Authentication required. Please provide a Bearer token.',
                },
              },
            },
          },
          '404': {
            description: 'Event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Event not found.',
                },
              },
            },
          },
          '409': {
            description: 'Insufficient available seats or concurrent seat update conflict',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Only 2 seat(s) available for this event.',
                },
              },
            },
          },
        },
      },
    },
    '/api/bookings/me': {
      get: {
        tags: ['Bookings'],
        summary: 'Get bookings for the logged-in user',
        description:
          'Returns paginated bookings with event details belonging to the authenticated user, ordered by booked_at DESC, id DESC, with optional status filter.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'status',
            in: 'query',
            required: false,
            schema: { $ref: '#/components/schemas/BookingStatus' },
          },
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
            description: 'Bookings retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PaginatedBookingsSuccessResponse' },
                example: {
                  success: true,
                  message: 'Bookings retrieved successfully.',
                  data: {
                    bookings: [
                      {
                        id: 1,
                        user_id: 2,
                        event_id: 1,
                        tickets: 3,
                        unit_price_paise: 99900,
                        total_price_paise: 299700,
                        status: 'CONFIRMED',
                        booked_at: '2026-12-13T05:10:00.000Z',
                        updated_at: '2026-12-13T05:10:00.000Z',
                        event_code: 'NCR-TECH-2027',
                        event_name: 'Delhi NCR Tech Summit',
                        venue: 'Gurugram Convention Center',
                        category: 'Technology',
                        event_date: '2027-03-15T10:00:00.000Z',
                      },
                    ],
                    pagination: {
                      page: 1,
                      limit: 10,
                      total: 1,
                      totalPages: 1,
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Invalid query parameters or unexpected body/params',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message:
                    "Validation Error: query.status - Invalid option: expected one of 'CONFIRMED'|'CANCELLED'",
                },
              },
            },
          },
          '401': {
            description: 'Authentication required or invalid/expired token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Authentication required. Please provide a Bearer token.',
                },
              },
            },
          },
        },
      },
    },
    '/api/bookings/{id}': {
      get: {
        tags: ['Bookings'],
        summary: 'Get a booking by ID',
        description:
          'Retrieves a single booking with event details. Enforces ownership unless user is ADMIN.',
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
            description: 'Booking retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SingleBookingWithEventSuccessResponse' },
                example: {
                  success: true,
                  message: 'Booking retrieved successfully.',
                  data: {
                    booking: {
                      id: 1,
                      user_id: 2,
                      event_id: 1,
                      tickets: 3,
                      unit_price_paise: 99900,
                      total_price_paise: 299700,
                      status: 'CONFIRMED',
                      booked_at: '2026-12-13T05:10:00.000Z',
                      updated_at: '2026-12-13T05:10:00.000Z',
                      event_code: 'NCR-TECH-2027',
                      event_name: 'Delhi NCR Tech Summit',
                      venue: 'Gurugram Convention Center',
                      category: 'Technology',
                      event_date: '2027-03-15T10:00:00.000Z',
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Invalid booking ID or unexpected body/query',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Validation Error: params.id - Booking ID must be a positive integer.',
                },
              },
            },
          },
          '401': {
            description: 'Authentication required or invalid/expired token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Authentication required. Please provide a Bearer token.',
                },
              },
            },
          },
          '403': {
            description: 'Booking belongs to another user (and requester is not ADMIN)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'You do not have permission to view this booking.',
                },
              },
            },
          },
          '404': {
            description: 'Booking not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Booking not found.',
                },
              },
            },
          },
        },
      },
    },
    '/api/bookings/{id}/cancel': {
      post: {
        tags: ['Bookings'],
        summary: 'Cancel a booking and restore seats',
        description:
          'Locks booking and event rows inside a transaction, verifies ownership (or ADMIN), prevents double cancellation (409) and cancellation after event start (400), restores available_seats = LEAST(total_seats, available_seats + tickets), and sets status to CANCELLED.',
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
            description: 'Booking cancelled and seats restored',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SingleBookingSuccessResponse' },
                example: {
                  success: true,
                  message: 'Booking cancelled and seats restored.',
                  data: {
                    booking: {
                      id: 1,
                      user_id: 2,
                      event_id: 1,
                      tickets: 3,
                      unit_price_paise: 99900,
                      total_price_paise: 299700,
                      status: 'CANCELLED',
                      booked_at: '2026-12-13T05:10:00.000Z',
                      updated_at: '2026-12-13T05:15:00.000Z',
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Invalid booking ID, unexpected body/query, or event already started/passed',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Booking cannot be cancelled after the event has started.',
                },
              },
            },
          },
          '401': {
            description: 'Authentication required or invalid/expired token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Authentication required. Please provide a Bearer token.',
                },
              },
            },
          },
          '403': {
            description: 'Booking belongs to another user (and requester is not ADMIN)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'You do not have permission to cancel this booking.',
                },
              },
            },
          },
          '404': {
            description: 'Booking or associated event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Booking not found.',
                },
              },
            },
          },
          '409': {
            description: 'Booking is already cancelled',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  message: 'Booking is already cancelled.',
                },
              },
            },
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