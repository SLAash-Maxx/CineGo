# Seat Duplicate and Hall Validation Testing

## Module

Member 5 - Seat Management

## Objective

Verify seat uniqueness within individual cinema halls
and prevent invalid reservations involving seats from
different halls.

## Test Environment

- Node.js
- Express
- MongoDB 8.0 for reservation tests
- Mongoose
- Mocha
- Supertest
- Docker replica set

CRUD tests used a generated test database on the local
MongoDB instance.

Reservation tests used an isolated temporary MongoDB
replica set on port 27018.

## Duplicate Seat Validation

Seat uniqueness is enforced using the combination of
hall ID, row and seat number.

| Test | Expected | Result |
| --- | --- | --- |
| Lowercase duplicate row | 409 | Passed |
| Whitespace duplicate row | 409 | Passed |
| Same seat in different halls | 201 | Passed |
| Duplicate physical seat | 409 | Passed |
| Missing hall | 404 | Passed |
| Inactive hall creation | 409 | Passed |
| Inactive hall availability | Rejected | Passed |

## Reservation Validation

| Test | Expected | Result |
| --- | --- | --- |
| Mixed hall seat selection | 409 | Passed |
| Seat belonging to another hall | 409 | Passed |
| Duplicate release seat IDs | 400 | Passed |

## Reservation Integrity

The mixed hall integration test submitted one valid seat
and one seat belonging to another hall.

The reservation request was rejected.

The database was queried after rejection to verify that
no partial reservation records existed for either seat
in the requested showtime.

## Execution Results

| Test group | Passed |
| --- | --- |
| CRUD and hall validation | 7 |
| Wrong hall reservation | 2 |
| Duplicate release validation | 1 |
| Total | 10 |

All ten targeted integration tests passed.

## Test Configuration

The following environment flags enable the corresponding
database integration suites.

- RUN_SEAT_DB_TESTS=1
- RUN_SEAT_HOLD_TESTS=1
- RUN_SEAT_RELEASE_TESTS=1

Database integration tests require isolated test databases.

## Test Scope

These results cover database-backed controller and
reservation service validation.

Authenticated end-to-end HTTP authorization testing
is outside the scope of these targeted tests.

## Evidence

The execution transcript was saved locally.

The temporary MongoDB replica set container was removed
after the test execution.
