
# CineGo - Seat Reservation API

> **Day 07 Update:** This document records the Day 06
> implementation milestone and its historical test results.
> Socket.IO real-time seat updates have since been implemented.
> The latest regression suite contains 209 passing tests.
> See [Seat Real-Time API](seat-realtime-api.md) and
> [Runtime Verification](seat-runtime-verification.md)
> for the latest implementation status and evidence.

## 1. Overview

The Seat Reservation module manages temporary seat holds,
secure seat releases and automatic expiry cleanup.

- Module: Seat Management
- Owner: Member 5
- Branch: feature/seats
- Milestone: Day 06

## 2. API Endpoints

| Method | Endpoint | Intended Access |
|--------|----------|-----------------|
| POST | /api/seats/hold | Authenticated customer |
| POST | /api/seats/release | Authenticated customer |
| GET | /api/seats/availability/:showtimeId | Public |

### Current Authentication Status

The hold and release endpoints are registered but temporarily
return HTTP 503 until Member 1's authentication middleware
is integrated.

This fail-closed approach prevents unauthorized reservations.

The controllers and services have been tested independently
using an isolated test application with simulated authentication.

## 3. Hold Seats API

### Endpoint

POST /api/seats/hold

### Request Headers After Authentication Integration

Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json

### Example Request Body

```json
{
    "showtimeId": "507f1f77bcf86cd799439011",
    "seatIds": [
        "507f1f77bcf86cd799439012",
        "507f1f77bcf86cd799439013"
    ]
}
```

### Example Success Response - HTTP 200

```json
{
    "success": true,
    "message": "Seats held successfully",
    "data": {
        "showtimeId": "507f1f77bcf86cd799439011",
        "seatIds": [
            "507f1f77bcf86cd799439012",
            "507f1f77bcf86cd799439013"
        ],
        "expiresAt": "2026-12-17T10:05:00.000Z",
        "totalSeats": 2
    }
}
```

The expiry timestamp is illustrative and is calculated
dynamically by the backend.

### Hold Validation Rules

- Require an authenticated user identity.
- Validate MongoDB ObjectId formats.
- Require at least one seat ID.
- Reject duplicate seat IDs.
- Verify that the showtime exists.
- Accept only scheduled future showtimes.
- Verify that the associated hall is active.
- Verify that selected seats belong to the correct hall.
- Reject unavailable seats.
- Reject booked seats and active reservations.
- Protect booking-linked reservations.
- Protect reservations with missing or null expiry times.
- Allow eligible expired temporary holds to be acquired again.
- Acquire all selected seats atomically.

## 4. Seat Hold Duration

The maximum temporary hold duration is five minutes.

The actual expiry time is calculated as:

    expiresAt = min(currentTime + 5 minutes, showtimeStartTime)

A temporary hold must not extend beyond the showtime start.

The frontend should use the server-provided expiresAt value
when implementing the reservation countdown timer.

## 5. Atomic Reservation Protection

MongoDB transactions are used to acquire multiple seats
as a single operation.

The SeatReservation model has a unique compound index on:

- showtimeId
- seatId

This prevents duplicate reservation records for the same
seat and showtime.

When multiple customers attempt to hold the same seat,
only one successful reservation is permitted.

If any selected seat cannot be acquired, the transaction
is rolled back.

The same physical seat may be reserved independently
for different showtimes.

## 6. Release Seats API

### Endpoint

POST /api/seats/release

### Example Request Body

```json
{
    "showtimeId": "507f1f77bcf86cd799439011",
    "seatIds": [
        "507f1f77bcf86cd799439012",
        "507f1f77bcf86cd799439013"
    ]
}
```

### Example Success Response - HTTP 200

```json
{
    "success": true,
    "message": "Seat release request processed successfully",
    "data": {
        "showtimeId": "507f1f77bcf86cd799439011",
        "requestedSeats": 2,
        "releasedSeats": 2,
        "notReleasedSeats": 0
    }
}
```

### Release Rules

- Require an authenticated user identity.
- Validate showtime and seat IDs.
- Release only reservations belonging to the current user.
- Release only reservations with held status.
- Protect booked seats.
- Protect booking-linked reservations.
- Protect reservations belonging to other showtimes.
- Allow eligible expired holds to be released.
- Allow partial release of eligible seats.
- Safely handle repeated release requests.

The release operation does not require the showtime
to remain scheduled.

A successful response may contain zero released seats
when no eligible reservations are found.

## 7. Authentication and Ownership Protection

The controllers obtain the authenticated user identity from:

```javascript
req.user?.id
```

The request body is not trusted as a source of user identity.

A customer cannot release another customer's reservation
by submitting a different userId in the request body.

Real JWT verification and account authorization must be
provided by Member 1's authentication middleware.

The test-only authentication simulation must never be
registered in the production application.

## 8. HTTP Response Codes

| Code | Description |
|------|-------------|
| 200 | Hold or release request processed successfully |
| 400 | Invalid request data |
| 401 | Missing or invalid authenticated identity |
| 404 | Required showtime not found during hold validation |
| 409 | Seat conflict or unavailable showtime/hall |
| 500 | Unexpected server error |
| 503 | Authentication integration is not configured |

The 401 responses are verified at controller level.
The actual protected routes currently return 503.

### Example Conflict Response

```json
{
    "success": false,
    "message": "One or more seats are already reserved",
    "errors": []
}
```

### Current Hold and Release Route Response

HTTP 503

```json
{
    "success": false,
    "message": "Customer authentication is not configured",
    "errors": []
}
```

## 9. Automatic Expiry Cleanup

The expiry service removes reservations only when:

- status is held.
- bookingId is null or missing.
- expiresAt is a valid BSON date.
- expiresAt is less than or equal to the cleanup cutoff.

The cleanup operation protects:

- Booked reservations.
- Booking-linked reservations.
- Unexpired temporary holds.
- Reservations with missing expiry times.
- Reservations with null expiry times.

Expired eligible holds are also ignored by the availability
service and can be acquired again by the hold service.

Seat availability does not depend exclusively on the
periodic cleanup operation.

## 10. Expiry Scheduler

The automatic expiry scheduler is configured to:

- Run cleanup immediately after startup.
- Run cleanup every 60 seconds.
- Prevent duplicate timers within a scheduler instance.
- Prevent overlapping cleanup operations.
- Log successful deletions when records are removed.
- Handle cleanup errors without stopping future executions.
- Clear the scheduled timer when stopped.

Scheduler unit tests have passed.

Live server expiry deletion and shutdown behavior still
require final runtime verification.

## 11. Database Requirements

The reservation module uses:

- seats
- seatreservations
- showtimes
- halls

MongoDB transactions require a replica set or another
transaction-capable MongoDB deployment.

The local integration test environment uses:

    Host: 127.0.0.1
    Port: 27018
    Replica Set: rs0

Example local development connection URI:

    mongodb://127.0.0.1:27018/cinego?replicaSet=rs0&directConnection=true

This is an example configuration, not confirmation that
the running application already uses this connection.

The actual backend MONGO_URI must be verified before
enabling authenticated reservation endpoints.

Integration tests use separate temporary databases.
Application database records must not be deleted by tests.

## 12. Testing and Validation

Testing tools:

- Mocha
- Supertest
- MongoDB
- Mongoose
- Node.js assert

### Verified Day 06 Results

| Test milestone | Total passing |
|----------------|---------------|
| Seat hold input validation | 71 |
| Atomic seat holding | 84 |
| Secure seat release | 98 |
| Safe expiry cleanup | 117 |
| Automatic expiry scheduler | 124 |
| Protected reservation routes | 129 |
| Controller integration testing | 143 |

Latest full regression result:

- Passing: 143
- Failing: 0
- New controller integration tests: 14
- Full regression execution time: approximately 5 seconds

### Run All Seat Tests Using Windows CMD

From the project root:

```cmd
set RUN_SEAT_DB_TESTS=1
set RUN_SEAT_HOLD_TESTS=1
set RUN_SEAT_RELEASE_TESTS=1
set RUN_SEAT_EXPIRY_TESTS=1
set RUN_SEAT_CONTROLLER_TESTS=1
set RUN_SEAT_REALTIME_TESTS=1
npm --prefix backend test
```

### Run Controller Integration Tests

```cmd
set RUN_SEAT_CONTROLLER_TESTS=1
npm --prefix backend test -- --grep "Seat Reservation Controller Integration Tests"
```

The controller integration tests verify HTTP responses,
database changes, concurrency and reservation ownership.

They use simulated authentication and do not verify
real JWT tokens or actual user accounts.

## 13. Pending Integration - Member 1 Authentication

Status: PENDING

The authentication module was not available in the develop
branch when Day 06 reservation routes were implemented.

Temporary fail-closed middleware currently protects
customer and admin endpoints.

### Integration Checklist

- [ ] Fetch the latest remote branches.
- [ ] Verify that Member 1's authentication module is merged.
- [ ] Inspect the authentication middleware and user model.
- [ ] Verify middleware dependencies and JWT configuration.
- [ ] Safely integrate develop into feature/seats.
- [ ] Resolve merge conflicts without removing seat features.
- [ ] Replace temporary requireAdmin middleware.
- [ ] Replace temporary requireCustomerAuth middleware.
- [ ] Apply requireAuth to protected endpoints.
- [ ] Apply the agreed customer role authorization.
- [ ] Apply requireRole("admin") to admin endpoints.
- [ ] Verify that req.user.id matches the agreed contract.
- [ ] Test missing, invalid and expired JWT tokens.
- [ ] Test inactive user accounts.
- [ ] Test customer and admin role restrictions.
- [ ] Test reservation ownership using real authenticated users.
- [ ] Replace temporary HTTP 503 route tests.
- [ ] Run full regression testing.
- [ ] Commit and push authentication integration separately.

Do not enable unprotected reservation routes as a workaround.

## 14. Pending Integration - Member 6 Booking Module

Status: PENDING

The booking module must coordinate with SeatReservation
records during booking confirmation and cancellation.

### Integration Checklist

- [ ] Review the latest booking model and service contracts.
- [ ] Verify that selected seats belong to the authenticated user.
- [ ] Verify that holds have not expired before confirmation.
- [ ] Coordinate booking creation and reservation updates atomically.
- [ ] Associate confirmed reservations with booking IDs.
- [ ] Convert confirmed reservations to booked status.
- [ ] Coordinate payment failure and cancellation behavior.
- [ ] Prevent duplicate bookings during concurrent requests.
- [ ] Verify that expiry cleanup cannot remove confirmed bookings.
- [ ] Run cross-module integration tests.

The booking lifecycle integration is not yet verified.

## 15. Pending Integration - Member 3 and Member 4

- [ ] Verify hall model compatibility with Member 3.
- [ ] Verify hall status and seat capacity contracts.
- [ ] Verify showtime model compatibility with Member 4.
- [ ] Verify hallId, startTime and status fields.
- [ ] Test seat availability using actual shared module records.

## 16. Socket.IO Integration

Status: BACKEND IMPLEMENTED AND TESTED

- [x] Implement showtime room subscriptions.
- [x] Support showtime:join and showtime:leave.
- [x] Broadcast seats:updated after successful seat holds.
- [x] Broadcast seats:updated after successful seat releases.
- [x] Broadcast updates after expiry cleanup.
- [x] Prevent exposure of private customer information in seat update payloads.
- [x] Test simultaneous customer sessions.
- [x] Implement connection-level security limits.
- [ ] Coordinate booking confirmation and cancellation events.
- [ ] Complete frontend Socket.IO integration.

See seat-realtime-api.md for the current event contracts.

## 17. Remaining Runtime Verification

- [x] Verify local backend replica set configuration and startup.
- [x] Verify backend health API.
- [x] Verify scheduler startup.
- [x] Verify actual periodic expiry cleanup in an isolated process.
- [x] Complete backend real-time seat updates.
- [ ] Verify required unique indexes in the application database.
- [ ] Verify automatic expiry deletion on the running application server.
- [ ] Verify scheduler lifecycle and server shutdown behavior.
- [ ] Complete authentication integration.
- [ ] Complete booking integration.
- [ ] Integrate customer seat selection frontend.
- [ ] Integrate admin seat management frontend.
- [ ] Complete end-to-end system testing.

See seat-runtime-verification.md for runtime evidence.

## 18. Day 06 Implementation History

| Commit | Description |
|--------|-------------|
| 02acaa8 | Seat hold input validation |
| 9abbc4c | Atomic seat holding |
| 4bdf967 | Secure seat release |
| 0f1e2d6 | Safe expiry cleanup |
| 1bf29d5 | Automatic expiry scheduler |
| 691b1f8 | Reservation controllers and protected routes |
| 33c77b1 | Controller integration and ownership tests |

## 19. Milestone Summary

Day 06 implemented and validated the core seat reservation
backend services, controllers, temporary route protection
and expiry management with 143 passing tests.

Day 07 extended the module with Socket.IO real-time updates,
security controls and runtime verification.

The latest full regression suite contains 209 passing tests.

Authentication, shared booking integration, frontend
integration and full application end-to-end verification
remain pending.

See seat-realtime-api.md for Day 07 event contracts.

Completion of these milestones does not represent
completion of the entire Seat Management module.
