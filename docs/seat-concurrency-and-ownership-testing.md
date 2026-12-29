# Seat Concurrency and Ownership Testing

## Module

Member 5 - Seat Management

## Objective

Verify concurrent seat reservations, atomic database
operations and reservation ownership protection.

## Test Environment

- Node.js
- MongoDB 8.0
- Mongoose
- Mocha
- Docker
- Isolated single-node MongoDB replica set
- Local testing port 27018

## Concurrent Reservation Scenarios

| Scenario | Expected behaviour | Result |
| --- | --- | --- |
| Identical multi-seat requests | One successful customer | Passed |
| Reversed seat order | One consistent reservation owner | Passed |
| Overlapping seat requests | No partial reservations | Passed |
| Independent seat requests | Both customers succeed | Passed |
| Concurrent single-seat requests | One successful customer | Passed |
| Transaction failure | Roll back partial changes | Passed |
| Different showtimes | Independent reservations | Passed |

## Ownership Validation

The integration tests verify that customers can release
their own eligible reservations.

A second customer attempted to release two seats held
by the original customer.

The service reported zero released seats and two
unreleased seats.

The database retained the original reservation identifiers,
seat identifiers, ownership, held status and expiry times.

The original customer subsequently released both seats.

## Database Integration Results

| Test group | Passed executions |
| --- | --- |
| Seat hold integration | 20 |
| Seat release integration | 15 |
| Repeated concurrency scenarios | 30 |
| Total | 65 |

Three concurrency scenarios were repeated across ten rounds.

All ten rounds completed successfully.

An earlier baseline verification also completed
22 successful test executions.

Repeated executions are included separately from
the number of distinct test cases.

## Regression Results

| Test group | Result |
| --- | --- |
| Backend automated tests | 359 passed |
| Backend pending tests | 126 pending |
| Frontend automated tests | 450 passed |
| Frontend failures | 0 |
| Lint errors | 0 |
| Lint warnings | 7 |
| Production build | Passed |

## Execution Configuration

The database integration suites are enabled using
the following environment variables.

- RUN_SEAT_HOLD_TESTS=1
- RUN_SEAT_RELEASE_TESTS=1

An isolated MongoDB replica set is required.

## Test Files

- backend/tests/integration/seat.hold.test.js
- backend/tests/integration/seat.release.test.js

## Evidence

Execution transcripts were captured locally for
baseline testing, database integration testing
and regression verification.

The temporary database container was removed
after testing.

## Scope and Limitations

These tests verify reservation service behaviour
against an isolated MongoDB database.

They do not establish production load capacity,
authenticated HTTP authorization or complete
booking workflow integration.

Shared authentication and end-to-end booking
integration require separate verification.
