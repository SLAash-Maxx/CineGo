# Seat Authentication and Real-Time Integration Testing

## Module

Member 5 - Seat Management

## Objective

Integrate shared JWT authentication with seat management,
verify administrative access control and validate real-time
seat reservation behaviour using authenticated customers.

## Authentication Integration

The seat management module uses shared JWT authentication.

The original seat route authentication changes contributed
by SLAash-Maxx were incorporated with Git authorship preserved.

Administrative seat operations require administrator access.

Seat reservation and release operations require authentication.

Public seat availability remains accessible to guests.

## API Access Control

| Endpoint | Method | Access |
| --- | --- | --- |
| /api/seats/hall/:hallId | GET | Public |
| /api/seats/availability/:showtimeId | GET | Public |
| /api/seats/:id | GET | Admin |
| /api/seats | POST | Admin |
| /api/seats/:id | PUT | Admin |
| /api/seats/:id | DELETE | Admin |
| /api/seats/hold | POST | Authenticated |
| /api/seats/release | POST | Authenticated |

## Socket.IO Authentication

- JWT authentication during socket connection
- Active account verification
- Database-backed user identity and role validation
- Guest access to public seat availability
- Invalid and expired token rejection
- Automatic disconnection when authentication expires
- Frontend login and logout synchronization
- Stored authentication session synchronization

## Real-Time Communication

| Event | Direction | Purpose |
| --- | --- | --- |
| showtime:join | Client to server | Join a showtime room |
| showtime:leave | Client to server | Leave a showtime room |
| seats:updated | Server to client | Refresh seat availability |

Supported seat update reasons are hold, release and expiry.

Public seat events contain only the showtime identifier
and update reason.

Private customer information is excluded.

## Test Environment

- Node.js
- Express
- MongoDB 8.0
- Isolated MongoDB replica set
- Docker
- Mongoose
- JWT
- Socket.IO
- Mocha
- Supertest
- Playwright
- Google Chrome
- React production build

## Real Database Authentication Testing

| Scenario | Result |
| --- | --- |
| Customer registration and login | Passed |
| Administrator login | Passed |
| Guest write protection | Passed |
| Customer administration restrictions | Passed |
| Administrator seat creation | Passed |
| Administrator seat retrieval | Passed |
| Administrator seat update | Passed |
| Administrator seat deletion | Passed |
| Authenticated reservation | Passed |
| Reservation ownership | Passed |
| Double reservation protection | Passed |
| Unauthorized release protection | Passed |
| Owner reservation release | Passed |

Twenty checks completed successfully.

## Real-Time Database Testing

Two authenticated customers joined the same showtime room.

A guest subscribed to a different showtime room.

| Recipient | Expected events | Actual events |
| --- | --- | --- |
| Customer A | 3 | 3 |
| Customer B | 3 | 3 |
| Other showtime guest | 0 | 0 |

Successful hold, release and expiry operations generated
the expected seat availability notifications.

Failed reservations and unauthorized release attempts
did not generate additional notifications.

Expiry verification used an expired reservation and
the scheduler startup cleanup operation.

Eighteen checks completed successfully.

## Administrator Browser Testing

Browser automation used an authenticated backend,
a production frontend build and isolated MongoDB storage.

| Operation | Expected capacity | Actual capacity |
| --- | --- | --- |
| Empty hall | 0 | 0 |
| Create seat B5 | 1 | 1 |
| Deactivate seat | 0 | 0 |
| Reactivate seat | 1 | 1 |
| Delete seat | 0 | 0 |

Database verification confirmed seat creation,
seat type modification, deactivation, reactivation,
delete cancellation and deletion.

Eighteen checks completed successfully.

## Customer Browser Testing

Two independent browser contexts authenticated
separate customer accounts.

The following workflows were verified.

- Both customers viewed the same available seat.
- Unavailable seats remained disabled.
- Both authenticated sockets joined the showtime room.
- Customer A reserved seat A1.
- Customer B received the availability update.
- Customer A released the reservation.
- Customer B received restored availability.
- Customer B reserved the same seat.
- Database ownership matched Customer B.
- Customer A received the updated availability.
- Final cancellation removed the reservation.

No manual browser refresh was required.

Seventeen checks completed successfully.

## Additional Integration Verification

| Test group | Passed checks |
| --- | --- |
| Real database JWT authentication | 20 |
| Real-time database integration | 18 |
| Administrator browser CRUD | 18 |
| Customer browser integration | 17 |
| Total | 73 |

## Database Integration Test Results

The default backend test execution reported 129 pending
database integration tests.

All seven database suites were subsequently enabled
and executed separately using an isolated MongoDB
replica set on port 27018.

The test runner preserved the original test database
names and redirected database connections to the
temporary MongoDB instance.

| Test suite | Passed | Failed |
| --- | --- | --- |
| Seat CRUD | 30 | 0 |
| Seat expiry | 22 | 0 |
| Seat hold | 20 | 0 |
| Seat release | 15 | 0 |
| Seat real-time integration | 10 | 0 |
| Seat reservation controller | 30 | 0 |
| Authentication flow | 2 | 0 |
| Total | 129 | 0 |

All 129 database tests passed with zero pending
tests during the dedicated database execution.

## Database Test Configuration

- RUN_SEAT_DB_TESTS=1
- RUN_SEAT_EXPIRY_TESTS=1
- RUN_SEAT_HOLD_TESTS=1
- RUN_SEAT_RELEASE_TESTS=1
- RUN_SEAT_REALTIME_TESTS=1
- RUN_SEAT_CONTROLLER_TESTS=1
- MONGO_TEST_URI pointing to an isolated test database

Database tests must use isolated test databases because
their cleanup operations remove test records.

## Final Regression Results

| Test category | Passed |
| --- | --- |
| Backend default automated tests | 401 |
| Backend database integration tests | 129 |
| Frontend automated tests | 470 |
| Total automated tests | 1000 |

These totals combine separate automated test executions
across the CineGo project.

The dedicated JWT and Socket.IO verification suite
also completed 48 successful tests. These are excluded
from the combined total to avoid duplicate counting.

Additional browser and integration checks are reported
separately.

## Build and Code Quality

| Verification | Result |
| --- | --- |
| Frontend production build | Passed |
| Docker Compose configuration | Passed |
| Git diff validation | Passed |
| Lint errors | 0 |
| Lint warnings | 2 |

The lint warnings were reported in ShowtimeManagement.jsx
and Checkout.jsx.

## Test Evidence

Local execution logs and browser screenshots were captured
for authentication, administration, customer reservations,
real-time synchronization and database verification.

Temporary MongoDB containers were removed after testing.

The additional browser and database verification runs
were performed separately from the default CI workflow.

## Scope and Limitations

The verified workflows cover authenticated seat management,
reservation ownership, database persistence and real-time
seat availability.

Complete booking confirmation, payment processing,
production load testing and network recovery require
separate verification.
