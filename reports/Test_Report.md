# Test Report – Event Ticket Booking System

## 1. Project Information

| Field | Details |
| :--- | :--- |
| **Project Name** | Event Ticket Booking System (`event-ticket-booking`) |
| **Version** | 1.0.0 |
| **Backend** | Node.js (ES Modules), TypeScript (`~6.0.3`), Express.js (`^5.3.0`) |
| **Database** | MySQL (`mysql2` `^3.26.6`, test DB: `event_ticket_booking_system_test`) |
| **Testing Framework** | Vitest (`v5.1.2`) |
| **API Testing** | Supertest (`^7.3.2`), Postman (Collection v2.1) |
| **Report Date** | 13-12-2026 |
| **Tested By** | Ansh Budhiraja |

---

## 2. Testing Objective

The objective of testing was to verify that the Event Ticket Booking System backend works reliably across all functional workflows, validates and rejects invalid or unexpected inputs, enforces JWT authentication, session revocation, and role-based access control (`USER` vs. `ADMIN`), and maintains strict transactional seat inventory consistency during ticket booking and cancellation.

---

## 3. Testing Scope

The following modules and capabilities were tested across unit and integration test suites:

* User Registration and Authentication (`POST /api/auth/register`, `POST /api/auth/login`)
* JWT Access Token (`sid` claim), Refresh Token Rotation (`POST /api/auth/refresh`), and Immediate Logout Revocation (`POST /api/auth/logout`)
* Authenticated User Profile Retrieval (`GET /api/auth/me`)
* Event Creation and Lifecycle Management (`POST`, `PATCH`, `PUT`, `DELETE /api/events`)
* Public Event Listing and Multi-Criteria Search/Filtering (`GET /api/events/upcoming`, `GET /api/events/search`, `GET /api/events/:id`)
* Admin Seat Capacity Management (`POST /api/events/:id/seats`)
* Single-Step Direct Ticket Booking (`POST /api/bookings`)
* User Booking History and Ownership Enforcement (`GET /api/bookings/me`, `GET /api/bookings/:id`)
* Transactional Booking Cancellation and Seat Restoration (`POST /api/bookings/:id/cancel`)
* Health Check and OpenAPI/Swagger Endpoints (`GET /health`, `GET /api-docs`, `GET /api-docs.json`)
* Strict Input Validation (`body`, `params`, `query`, `headers`, `cookies`) and Consistent Error Handling

---

## 4. Testing Environment

| Component | Configuration |
| :--- | :--- |
| **Runtime** | Node.js (ES Modules) |
| **Language** | TypeScript (`~6.0.3`) |
| **Framework** | Express.js (`^5.3.0`) |
| **Database** | MySQL (`event_ticket_booking_system_test`) |
| **Test Framework** | Vitest (`v5.1.2`) |
| **API Testing** | Supertest (`^7.3.2`) / Postman |
| **API Documentation** | Swagger UI / OpenAPI 3.0.3 (`/api-docs`, `/api-docs.json`) |
| **Operating System** | Windows (PowerShell) |

---

## 5. Test Execution Summary

| Metric | Result |
| :--- | :--- |
| **Total Test Files** | 7 (4 Integration Suites, 3 Unit Suites) |
| **Total Test Cases** | 43 |
| **Passed** | 43 |
| **Failed** | 0 |
| **Skipped** | 0 |
| **Pass Percentage** | 100% |
| **Execution Duration** | 26.55s |

### Suite-by-Suite Breakdown

| Test Suite File | Type | Passed | Failed | Duration |
| :--- | :--- | :---: | :---: | :---: |
| `tests/integration/auth.test.ts` | Integration | 7 | 0 | 6113ms |
| `tests/integration/events.test.ts` | Integration | 5 | 0 | 3026ms |
| `tests/integration/bookings.test.ts` | Integration | 5 | 0 | 5363ms |
| `tests/integration/health.test.ts` | Integration | 3 | 0 | 112ms |
| `tests/unit/auth.unit.test.ts` | Unit | 8 | 0 | 34ms |
| `tests/unit/events.unit.test.ts` | Unit | 8 | 0 | 28ms |
| `tests/unit/bookings.unit.test.ts` | Unit | 7 | 0 | 32ms |
| **Total** | **All** | **43** | **0** | **26.55s** |

---

## 6. Functional Test Cases

| Test ID | Module | Test Scenario | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-01** | Authentication | Register with valid details | User registered successfully with `USER` role, hashed password, access token, and `HttpOnly` refresh cookie (`201`) | Returned `201`, excluded `password_hash`, issued JWT access token, and set `HttpOnly` `refreshToken` cookie | **PASS** |
| **TC-02** | Authentication | Register with existing email | Duplicate email rejected with conflict status (`409`) | Returned `409` with duplicate email error message | **PASS** |
| **TC-03** | Authentication | Login with valid credentials | Authentication successful; issues new access token and replaces prior active session (`200`) | Returned `200`, issued new session tokens, and invalidated older login refresh session (`401` on stale refresh) | **PASS** |
| **TC-04** | Authentication | Login with incorrect password or unknown email | Unauthorized response (`401`) | Returned `401` for both invalid password and non-existent user | **PASS** |
| **TC-05** | Events | Create event as `ADMIN` | Event created successfully (`201`) and duplicate `event_code` rejected (`409`) | Returned `201` with created event and `409` when reusing `event_code` | **PASS** |
| **TC-06** | Events | Create, update, delete, or add seats to event as `USER` | Access denied (`403`) | Returned `403 Forbidden` across all `ADMIN`-protected event endpoints | **PASS** |
| **TC-07** | Events | Search and list events using filters | Matching upcoming/filtered events returned (`200`), past events excluded from `/upcoming` | Returned `200` with accurate keyword, venue, category, and price-range matches | **PASS** |
| **TC-08** | Booking | Book available tickets | Booking confirmed (`201`), price snapshotted, and `available_seats` decremented | Returned `201` with status `CONFIRMED`, snapshotted `unit_price_paise` / `total_price_paise`, and decremented seats | **PASS** |
| **TC-09** | Booking | Book more tickets than available | Booking rejected (`409`) without altering seat count | Returned `409 Conflict` when requested tickets exceeded `available_seats` | **PASS** |
| **TC-10** | Booking | Book tickets for a past event | Booking rejected (`400`) | Returned `400 Bad Request` for events whose `event_date` had already passed | **PASS** |
| **TC-11** | Booking | Cancel own booking before event | Booking cancelled (`200`) and seats restored to event | Returned `200` with status `CANCELLED` and restored `available_seats` to original count | **PASS** |
| **TC-12** | Booking | Cancel or view another user's booking | Access denied (`403`) | Returned `403 Forbidden` when non-owner/non-admin attempted lookup or cancellation | **PASS** |
| **TC-13** | Booking | Cancel an already cancelled booking or after event start | Duplicate cancellation rejected (`409`); post-start cancellation rejected (`400`) | Returned `409` on repeat cancellation and `400` after `event_date` passed | **PASS** |
| **TC-14** | Booking | Transactional seat locking & inventory consistency | `FOR UPDATE` row locking prevents overselling and preserves seat counts | Verified atomic seat deduction on booking and `LEAST(total_seats, available_seats + tickets)` restoration on cancellation | **PASS** |
| **TC-15** | Validation | Submit invalid request data or revoked session token | Validation error (`400`) or unauthorized (`401`) returned | Returned `400` for malformed payloads, extra fields (e.g., role escalation), and invalid headers; returned `401` after logout | **PASS** |

---

## 7. Non-Functional Testing

* **Security:** Verified `bcryptjs` password hashing (never exposed in API responses), `HttpOnly` cookie attributes for refresh tokens, single-active-device session enforcement, immediate access token revocation upon `POST /api/auth/logout` via `refresh_sessions.session_id`, and strict RBAC enforcement (`USER` vs. `ADMIN`).
* **Data Integrity:** Verified transactional atomicity in MySQL for event updates, seat additions, ticket bookings, price snapshotting, and booking cancellations.
* **Concurrency:** Verified pessimistic row-level locking (`SELECT ... FOR UPDATE`) on `events` and `bookings` rows during booking creation and cancellation to prevent race conditions and negative seat counts.
* **Validation:** Verified strict Zod schemas (`.strict()`) across `body`, `params`, `query`, `headers`, and `cookies`, rejecting unexpected keys (such as `role: "ADMIN"` on registration or price overrides on booking) with `400`.
* **Error Handling:** Verified consistent `{ success: false, message: "..." }` JSON error responses across `400`, `401`, `403`, `404`, and `409` scenarios.

---

## 8. Bugs and Issues

| Issue ID | Description | Severity | Resolution | Status |
| :--- | :--- | :--- | :--- | :---: |
| **BUG-01** | Stateless JWT access tokens remained accepted on `GET /api/auth/me` until expiry even after `POST /api/auth/logout` deleted the refresh session. | Medium | Linked access tokens to active `refresh_sessions` rows via `session_id` (`sid` claim) and updated `authenticate` middleware to verify active session presence on every protected request. | **Resolved** |

No outstanding defects remain open; all 43 automated unit and integration tests pass.

---

## 9. Test Evidence

* **Vitest & Supertest CLI Execution Output (`npm test`):**
  * `Test Files: 7 passed (7)`
  * `Tests: 43 passed (43)`
  * `Duration: 26.55s`
* **Machine-Readable Test Output:** `reports/test-results.json` (generated via `npx vitest run --reporter=default --reporter=json --outputFile=reports/test-results.json`)
* **API Collection & Documentation:**
  * Postman Collection: `postman/event-ticket-booking-system.postman_collection.json`
  * Interactive OpenAPI 3.0.3 Swagger UI: `http://localhost:3000/api-docs` (`/api-docs.json`)

---

## 10. Final Test Conclusion

The executed unit and integration test suites thoroughly verified all authentication, session revocation, event management, search/filtering, single-step direct booking, cancellation, and input validation workflows. The application passed **43 out of 43** test cases (**100% pass rate**) with **0 failures** and meets all functional and data-integrity requirements.