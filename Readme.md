# Event Ticket Booking System - Backend API

A modular monolith REST API backend for an **Event Ticket Booking System**, built with **Node.js** (ES Modules), **TypeScript**, **Express**, and **MySQL**.

---

## Project Explanation

The **Event Ticket Booking System** backend provides a secure, concurrency-safe REST API for user authentication, event discovery and administration, and single-step ticket booking and cancellation.

### Key Architectural Highlights

* **Modular Monolith Architecture:** Organized into self-contained domain modules (`auth`, `events`, and `bookings`) with clear separation across `routes`, `controller`, `service`, `repository`, `schema`, and `types`, supported by shared error handling (`AppError`), standardized JSON responses, and structured logging.
* **Authentication & Immediate Session Revocation:**
  * Password hashing via `bcryptjs` and stateless short-lived JWT access tokens (`Authorization: Bearer <token>`) paired with `HttpOnly` refresh token cookies.
  * **Single-Active-Device Session Enforcement:** Each login, registration, or token refresh generates a unique session identifier (`session_id` / `sid`) stored in `refresh_sessions` and embedded inside the access token. Signing in on a new device replaces the prior session row, and `authenticate` middleware verifies the active `sid` against `refresh_sessions` on every protected request—ensuring `POST /api/auth/logout` or re-login immediately revokes prior access tokens.
  * Role-Based Access Control (`USER` and `ADMIN`) enforced via `authorize(...)` middleware.
* **Event Discovery & Admin Lifecycle:**
  * Public endpoints to browse upcoming events (`GET /api/events/upcoming`), search and filter events by keyword, venue, category, event code, date range, ticket price in paise, and seat availability (`GET /api/events/search`), and retrieve single event details (`GET /api/events/:id`).
  * `ADMIN`-restricted endpoints to create (`POST /api/events`), update (`PATCH` / `PUT /api/events/:id`), delete (`DELETE /api/events/:id`), and add seat capacity (`POST /api/events/:id/seats`) transactionally while preventing `total_seats` from dropping below already-booked seats.
* **Single-Step Direct Booking & Cancellation:**
  * `POST /api/bookings` executes inside a MySQL transaction with `SELECT ... FOR UPDATE` row locking on the event, validates `event_date > NOW()` and `available_seats >= tickets`, decrements `available_seats`, snapshots `unit_price_paise` and `total_price_paise`, and confirms the booking (`CONFIRMED`) immediately in one step.
  * `POST /api/bookings/:id/cancel` locks the booking and event rows, verifies ownership (or `ADMIN` role), blocks double cancellations (`409`) and post-start cancellations (`400`), restores `available_seats` (`LEAST(total_seats, available_seats + tickets)`), and updates status to `CANCELLED`.
* **Strict Request Validation & OpenAPI 3.0.3 Docs:**
  * Strict Zod validation (`validate(...)` middleware) enforces schemas across `body`, `params`, `query`, `headers`, and `cookies`, rejecting unexpected keys with `400`.
  * Interactive Swagger UI is served at `/api-docs` and the OpenAPI specification JSON at `/api-docs.json`.

---

## Tech Stack

* **Runtime & Language:** Node.js (ES Modules, `"type": "module"`), TypeScript (`~6.0.3`), `tsx` (`^4.23.15`)
* **Framework & Security:** Express (`^5.3.0`), Helmet (`^9.0.0`), CORS (`^2.8.6`), `cookie-parser` (`^1.4.7`)
* **Database & Validation:** MySQL (`mysql2` `^3.26.6`), Zod (`^4.6.7`), `dotenv` (`^18.0.10`)
* **Authentication & Documentation:** `jsonwebtoken` (`^9.0.3`), `bcryptjs` (`^3.0.3`), `swagger-ui-express` (`^5.0.1`)
* **Testing & Tooling:** Vitest (`^5.1.2`), Supertest (`^7.3.2`), ESLint (`^10.16.0`), `typescript-eslint` (`^8.75.0`), Prettier (`^3.10.2`)

---

## Repository Structure

```text
Event_Ticket_Booking_System/
├── logs/                  # Application and seed logs
├── migrations/            # SQL database schema migrations
├── scripts/               # DB migration, rollback, admin seed, and log cleanup scripts
├── src/
│   ├── config/            # MySQL pool, cookie, environment, and OpenAPI Swagger config
│   ├── middleware/        # authenticate, authorize (RBAC), Zod validate, error handlers
│   ├── modules/
│   │   ├── auth/          # Registration, login, refresh rotation, logout, /me
│   │   ├── events/        # Upcoming, search/filter, event CRUD, seat additions
│   │   └── bookings/      # Direct booking, user bookings list, details, cancellation
│   ├── shared/            # AppError and standardized response helpers
│   ├── app.ts             # Express app configuration & middleware mounting
│   └── server.ts          # HTTP server entry point (compiles to dist/server.js)
├── tests/
│   ├── setup/             # Isolated test env loader, DB ping/reset, test migrations
│   ├── unit/              # Vitest unit tests (schemas, middleware, service rules)
│   └── integration/       # Supertest + Vitest integration tests against MySQL
├── .env.example           # Environment variable template
├── eslint.config.js       # ESLint configuration
├── .prettierrc            # Prettier configuration
├── package.json           # Dependencies and npm scripts
├── tsconfig.json          # TypeScript compiler configuration
└── vitest.config.ts       # Vitest runner configuration
```

---

## Detailed Local Setup & Run Instructions

### Prerequisites

* **Node.js** (v20 or higher) and **npm**
* **MySQL** (v8.0 or higher running locally)

### Step 1: Clone the Repository & Install Dependencies

```bash
git clone https://github.com/Anshbudhiraja/Event_Ticket_Booking_System.git
cd event-ticket-booking
npm install
```

### Step 2: Configure Environment Variables

1. Create `.env` for local development and `.env.test` for isolated integration tests from `.env.example`:
   ```bash
   cp .env.example .env
   cp .env.example .env.test
   ```
2. Open `.env` and configure your MySQL database connection, server port, and JWT secrets:
   * `PORT` (e.g., `3000`)
   * `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` (e.g., `event_ticket_booking_system`)
   * `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (strong secret strings)
   * `JWT_ACCESS_EXPIRES_IN` (e.g., `15m`) and `JWT_REFRESH_EXPIRES_IN` (e.g., `7d`)
3. Open `.env.test` and point `DB_NAME` to an isolated test database (e.g., `event_ticket_booking_system_test`) so integration test resets never affect your local development data.

### Step 3: Create Databases, Run Migrations & Seed Admin

Ensure both your development database and test database exist in MySQL, then run the migration and seed scripts:

```bash
# Apply SQL migrations to the development database
npm run db:migrate

# Seed the initial ADMIN user account
npm run seed
```

### Step 4: Start the Backend Server

```bash
# Start in development mode with live file watching
npm run dev
```

Or build and run the compiled production output (`dist/server.js`):

```bash
npm run build
npm start
```

### Step 5: Verify Endpoints & Swagger Documentation

Once the server is running (default `http://localhost:3000`):

* **Health Check:** `GET http://localhost:3000/health`
* **Interactive Swagger UI:** `http://localhost:3000/api-docs`
* **OpenAPI 3.0.3 JSON:** `http://localhost:3000/api-docs.json`

---

## Running Tests

1. **Apply migrations to the test database:**
   ```bash
   npm run db:migrate:test
   ```

2. **Run unit and integration test suites:**
   ```bash
   # Run all unit and integration tests
   npm test

   # Or run suites individually
   npm run test:unit
   npm run test:integration
   ```

---

## Available Scripts

| Script | Command | Description |
| :--- | :--- | :--- |
| `dev` | `tsx watch src/server.ts` | Start backend server in watch mode |
| `build` | `tsc` | Compile TypeScript into `dist/` |
| `start` | `node dist/server.js` | Run compiled production server |
| `typecheck` | `tsc --noEmit` | Run TypeScript type checking without emitting files |
| `lint` | `eslint .` | Lint source and test files with ESLint |
| `format` | `prettier --write .` | Format codebase with Prettier |
| `db:migrate` | `tsx scripts/run-migrations.ts` | Run SQL migrations on development database |
| `db:rollback` | `tsx scripts/rollback-migrations.ts` | Roll back SQL migrations on development database |
| `seed` | `tsx scripts/seed-admin.ts` | Seed initial `ADMIN` user |
| `logs:clear` | `tsx scripts/clear-logs.ts` | Clear runtime application logs |
| `seed-logs:clear` | `tsx scripts/clear-seed-logs.ts` | Clear admin seed logs |
| `test` | `vitest run` | Run all unit and integration tests once |
| `test:watch` | `vitest` | Run Vitest in interactive watch mode |
| `test:unit` | `vitest run tests/unit` | Run unit tests |
| `test:integration` | `vitest run tests/integration` | Run integration tests |
| `db:migrate:test` | `tsx tests/setup/run-test-migrations.ts` | Run SQL migrations on test database |
| `db:rollback:test` | `tsx tests/setup/rollback-test-migrations.ts` | Roll back SQL migrations on test database |

---

## API Endpoints Summary

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | API uptime and MySQL connectivity ping |
| `POST` | `/api/auth/register` | Public | Register a new `USER` account and issue session tokens |
| `POST` | `/api/auth/login` | Public | Authenticate user and replace any prior active session |
| `POST` | `/api/auth/refresh` | Cookie | Rotate refresh session via `HttpOnly` cookie and issue new access token |
| `POST` | `/api/auth/logout` | Cookie | Revoke active refresh session and clear cookie |
| `GET` | `/api/auth/me` | Bearer | Retrieve authenticated user profile |
| `GET` | `/api/events/upcoming` | Public | Paginated list of upcoming events (`event_date > NOW()`) |
| `GET` | `/api/events/search` | Public | Search and filter events by keyword, venue, category, code, date, price, availability |
| `GET` | `/api/events/:id` | Public | Retrieve event details by ID |
| `POST` | `/api/events` | `ADMIN` | Create a new event |
| `PATCH` / `PUT` | `/api/events/:id` | `ADMIN` | Update event details and safely recalculate available seats |
| `DELETE` | `/api/events/:id` | `ADMIN` | Delete an event |
| `POST` | `/api/events/:id/seats` | `ADMIN` | Transactionally add seats to an event |
| `POST` | `/api/bookings` | Bearer | Book and confirm tickets atomically with `FOR UPDATE` row locking |
| `GET` | `/api/bookings/me` | Bearer | Paginated booking history for the logged-in user |
| `GET` | `/api/bookings/:id` | Bearer | Retrieve booking details (owner or `ADMIN`) |
| `POST` | `/api/bookings/:id/cancel` | Bearer | Cancel booking and restore seats to the event |

---

## My AI Usage

* **AI Tool Used:** Google Gemini
* **How AI Was Used Across Development:**
  * **Project Setup, Migrations & Seeding:** Used Gemini to structure the modular monolith folder layout, resolve TypeScript ESM import issues in migration/rollback/seed scripts, and refine MySQL DDL migrations and admin seeding logic.
  * **Environment Isolation & Validation:** Used Gemini to isolate `.env` and `.env.test` configuration loading (`env.ts` and `test-env.ts`), log active database connections in `database.ts`, and structure strict Zod validation schemas across `body`, `params`, `query`, `headers`, and `cookies`.
  * **Authentication & Session Revocation:** Collaborated with Gemini to link JWT access tokens (`sid` claim) to active `refresh_sessions` records (`session_id`) and update `authenticate` middleware so logout and concurrent logins immediately revoke prior access tokens.
  * **Events & Direct Booking Module:** Used Gemini to refine parameterized SQL search queries in the events repository and design the single-step direct booking and cancellation flow using MySQL `FOR UPDATE` row locks and price snapshotting.
  * **Documentation & Testing:** Used Gemini to align OpenAPI 3.0.3 Swagger response schemas/examples and generate Vitest unit and Supertest integration test suites for the `auth`, `events`, and `bookings` modules.
* **Verification & Review:** All AI-assisted code, SQL migrations, and tests were manually reviewed, adapted to project standards, verified with `npm run typecheck` and `npm run lint`, and validated against MySQL via `npm test`.
* **Prompt History:** Unedited AI chat history exports for this assessment are included in the `prompts/` directory at the root of the repository.