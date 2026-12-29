# Seat Expiry and Reservation Reclamation Testing

## Module

Member 5 - Seat Management

## Objective

Verify expired seat reservation handling, concurrent
reclamation, automatic cleanup and protection of
valid reservations.

## Test Environment

- Node.js
- MongoDB 8.0
- Mongoose
- Mocha
- Docker
- Isolated MongoDB replica set
- Socket.IO integration testing

## Additional Integration Tests

### Concurrent expired seat reclamation

Two customers attempted to reserve the same expired seat.

The test verified that only one customer successfully
acquired the reservation while the other received
a conflict error with status code 409.

The database contained exactly one reservation
with the correct new owner.

### Showtime expiry limitation

A showtime was configured to begin in two minutes.

The reservation expiry was limited to the showtime
start time instead of the normal five-minute duration.

The service response and persisted expiry were verified.

### Multiple expired seat reclamation

Two expired reservations were reclaimed together
by another customer.

Both reservations received the correct ownership
and expiry values.

An existing active reservation remained unchanged.

## Database Integration Results

| Test group | Passed executions |
| --- | --- |
| Seat expiry integration | 22 |
| Real-time integration | 10 |
| Repeated concurrent reclamation | 10 |
| Total | 42 |

All ten repeated concurrency rounds completed successfully.

An earlier baseline verification completed 88 successful
test executions across scheduler, frontend, expiry
and real-time test suites.

These execution counts include repeated tests.

## Automatic Scheduler Verification

The production scheduler was tested using an isolated
MongoDB replica set and its default sixty-second interval.

| Reservation | Expected behaviour | Result |
| --- | --- | --- |
| A1 | Remove expired hold at startup | Passed |
| A2 | Remove after periodic cleanup | Passed |
| A3 | Preserve active hold | Passed |
| A4 | Preserve booked seat | Passed |
| A5 | Preserve booking-linked reservation | Passed |

## Scheduler Results

- Cleanup executions completed twice.
- Two expiry notification payloads were verified.
- Periodic cleanup occurred after sixty seconds.
- Three protected reservation records remained unchanged.
- The temporary database container was removed.

The scheduler verification used a simulated Socket.IO
receiver to inspect notification payloads.

Separate real-time integration tests verified customer
event delivery and showtime room isolation.

## Regression Verification

| Check | Result |
| --- | --- |
| Backend automated tests command | Passed |
| Frontend automated tests command | Passed |
| Frontend lint command | Passed |
| Production build | Passed |
| Docker Compose configuration | Passed |
| Backend health endpoint | Passed |
| Git diff validation | Passed |

## Execution Configuration

The database integration tests use the following flags.

- RUN_SEAT_EXPIRY_TESTS=1
- RUN_SEAT_REALTIME_TESTS=1

The test database uses an isolated MongoDB replica set
on local port 27018.

## Evidence

Local execution transcripts were retained for baseline
verification, database testing, scheduler verification
and final regression checks.

## Scope

The verification covers expiry handling, reservation
reclamation, periodic cleanup and real-time notifications.

Authenticated end-to-end booking verification and
production load testing remain outside this test scope.
