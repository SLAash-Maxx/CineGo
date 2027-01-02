# Seat Network and Session Recovery

## Module

Member 5 - Seat Management

## Objective

Improve real-time seat availability reliability during
network interruptions, subscription timeouts and
authentication session expiry.

## Implemented Improvements

- Automatic showtime room subscription retries
- Bounded retry attempts
- Retry timer cleanup
- Recovery after network reconnection
- Automatic expired JWT session cleanup
- Guest seat availability restoration
- Replacement authentication session protection

## Subscription Retry Strategy

| Attempt | Delay |
| --- | --- |
| Initial subscription | Immediate |
| First retry | 1 second |
| Second retry | 2 seconds |
| Third retry | 4 seconds |

The acknowledgement timeout is five seconds.

Automatic retries stop after three unsuccessful retries.

Explicit server rejections do not trigger retries.

Pending retry timers are cleared when the connection
changes, a subscription succeeds or a component
unsubscribes.

## Authentication Session Recovery

The frontend monitors JWT expiration for session cleanup.

The backend remains responsible for token verification
and authorization.

When authentication expires, the frontend clears
the expired session and restores public seat
availability subscriptions where applicable.

Protected reservation operations require a valid
authenticated session.

## Network Interruption Verification

Two independent Chrome browser contexts were
authenticated using separate customer accounts.

The following scenarios were verified.

- Customer A and Customer B joined the same showtime.
- Customer A was placed offline.
- The existing socket transport was closed.
- Customer B reserved seat A1.
- Customer A returned online.
- The first room rejoin request was deliberately dropped.
- The subscription retried automatically.
- Customer A recovered the missed seat update.
- The browser page remained loaded.
- The final reservation was released successfully.

The observed rejoin request interval was 6019 ms.

Twenty browser integration checks passed.

## JWT Expiry Verification

A temporary test environment issued a short-lived
25-second authentication token.

The normal application token lifetime was unchanged.

| Scenario | Result |
| --- | --- |
| Authenticated socket expiry | Passed |
| Expired identity removal | Passed |
| Automatic session cleanup | Passed |
| Guest subscription restoration | Passed |
| Expired reservation request rejection | Passed |
| Public availability access | Passed |
| Real-time hold notification | Passed |
| Real-time release notification | Passed |
| Recovery without page reload | Passed |
| Fresh authentication | Passed |
| Reservation after login | Passed |

The expired token returned HTTP 401 and no reservation
record was created.

Twenty-four browser integration checks passed.

## Automated Recovery Tests

| Test group | Passed |
| --- | --- |
| Seat socket tests | 38 |
| Session expiry tests | 4 |
| Total | 42 |

## Database Integration Verification

All nine database suites were executed separately
against an isolated MongoDB replica set.

| Suite | Passed |
| --- | --- |
| Seat CRUD | 30 |
| Seat expiry | 22 |
| Seat hold | 20 |
| Seat release | 15 |
| Seat real-time | 10 |
| Seat reservation controller | 30 |
| Authenticated booking API | 32 |
| Booking repository | 36 |
| Authentication flow | 2 |
| Total | 197 |

The dedicated database execution completed with
zero failed and zero pending tests.

## Final Project Regression

| Category | Passed |
| --- | --- |
| Backend default automated tests | 477 |
| Backend database integration tests | 197 |
| Frontend automated tests | 506 |
| Total automated tests | 1180 |

The default backend execution reported 197 pending
database tests. These were subsequently enabled
and verified separately.

The recovery test suite was executed independently
and excluded from the combined total to avoid
duplicate counting.

## Additional Browser Verification

| Category | Passed checks |
| --- | --- |
| Network interruption recovery | 20 |
| JWT expiry recovery | 24 |
| Total | 44 |

## Build and Quality Verification

| Verification | Result |
| --- | --- |
| Frontend production build | Passed |
| Docker Compose configuration | Passed |
| Docker image build | Passed |
| Lint errors | 0 |
| Lint warnings | 3 |
| Git validation | Passed |

The lint warnings were reported in the booking
checkout and showtime management modules.

## Implementation Files

- frontend/src/modules/seats/services/seatSocket.js
- frontend/src/services/watchSessionExpiry.js
- frontend/src/context/AuthProvider.jsx

## Automated Test Files

- frontend/tests/seatSocket.test.js
- frontend/tests/seatSessionExpiry.test.mjs

## Evidence

Local test logs and browser screenshots were captured
during regression and recovery testing.

The browser verification used isolated test data,
temporary MongoDB containers and production frontend
builds.

## Scope and Limitations

Testing covered controlled network interruptions,
subscription timeouts and authentication expiry.

Browser recovery checks and dedicated database suites
were executed separately from the default CI workflow.

Production-scale load testing and complete payment
workflow verification remain separate activities.
