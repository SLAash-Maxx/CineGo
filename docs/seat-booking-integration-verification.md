# Seat and Booking Integration Verification

## Module

Member 5 - Seat Management

Verification date - 1 January 2027

## Objective

Verify seat reservations, real-time availability,
checkout integration, simulated payment, digital
ticket retrieval and booking cancellation.

## Implementation

- Configurable Docker checkout build arguments
- Configurable simulated payment integration
- Reusable Playwright browser automation
- Isolated MongoDB testing
- Reservation ownership protection
- Expired checkout protection
- Real-time cancellation and seat recovery

## Docker Configuration

Enable the following values in the Compose project
environment for local integration testing.

    VITE_SEAT_CHECKOUT_ENABLED=true
    VITE_BOOKING_MOCK=false
    ENABLE_SIMULATED_PAYMENTS=true

Rebuild the application using the following command.

    docker compose up -d --build

Checkout and simulated payments remain disabled
by default unless explicitly enabled.

Local MongoDB port overrides may be required.

## Test Environment

- Node.js
- Playwright 1.66.1
- Chromium
- Docker
- MongoDB 8.0
- Isolated replica set
- Two independent customer browser contexts
- Twelve temporary cinema seats

## Browser Integration Results

| Scenario | Result |
| --- | --- |
| Guest seat selection | Passed |
| Customer authentication | Passed |
| Seat reservation | Passed |
| Real-time availability | Passed |
| Seat release | Passed |
| Seat reclaim | Passed |
| Checkout navigation | Passed |
| Pending booking creation | HTTP 201 |
| Correct ticket price | LKR 1500 |
| Simulated payment | HTTP 200 |
| Booking confirmation | Passed |
| Digital ticket retrieval | HTTP 200 |
| Booked seat protection | Passed |

## Expired Checkout Protection

Customer B reserved seat A1 and opened checkout.

The isolated reservation expiry was moved into
the past and Customer A reclaimed the same seat.

Customer B attempted to submit the old checkout.

| Validation | Result |
| --- | --- |
| Expired checkout rejection | HTTP 409 |
| Customer feedback | Passed |
| Replacement ownership preserved | Passed |
| Invalid bookings created | 0 |
| Remaining valid reservations | 1 |

## Cancellation Protection

| Scenario | Result |
| --- | --- |
| Unauthorized cancellation | HTTP 403 |
| Owner cancellation | HTTP 200 |
| Booking history retained | Passed |
| Simulated refund recorded | Passed |
| Reservation removed | Passed |
| Live seat availability restored | Passed |
| Another customer reclaimed A1 | Passed |
| Repeated cancellation | HTTP 409 |
| Replacement reservation protected | Passed |

## Database Integration Results

| Test suite | Passed |
| --- | ---: |
| Authentication | 2 |
| Booking authenticated | 47 |
| Booking repository | 36 |
| Seat CRUD | 30 |
| Seat expiry | 22 |
| Seat hold | 20 |
| Seat real-time | 10 |
| Seat release | 15 |
| Seat reservation controller | 30 |
| Total | 212 |

The CRUD suite used a temporary database connection
override without modifying the original test source.

## Regression Results

| Category | Result |
| --- | ---: |
| Backend standard tests | 526 |
| Database integration tests | 212 |
| Frontend automated tests | 683 |
| Total passed executions | 1421 |
| Frontend failures | 0 |
| Lint errors | 0 |
| Lint warnings | 4 |
| Production build | Passed |
| Docker build | Passed |

All 212 pending database tests were subsequently
executed successfully in isolated environments.

The totals represent project-wide regression testing.
Browser automation results are recorded separately.

## Lint Review

- ShowtimeBrowser.jsx - one warning
- ShowtimeManagement.jsx - one warning
- Checkout.jsx - two warnings
- Seat Management module - zero warnings

## Reusable Browser Automation

Location:

    frontend/tests/browser/seatWorkflow/

Available scenarios:

- payment
- expiry
- cancellation
- all

Execution command after environment preparation:

    node frontend/tests/browser/seatWorkflow/run.cjs all

See the automation README for setup instructions.

## Scope and Limitations

- Authentication uses API requests.
- Cancellation uses authenticated API requests.
- Live availability is verified through Chromium.
- Expiry testing manipulates isolated test timestamps.
- Payments are simulated without real financial charges.
- Two-customer testing does not establish load capacity.
- GitHub CI and CD require separate verification.

## Evidence

Browser screenshots, execution logs, database test
summaries and build results were captured locally.

Temporary testing containers were removed after testing.
