# Admin Seat Management Regression Testing

## Module

Member 5 - Seat Management

## Objective

Verify the administrative seat management interface,
seat validation rules and enabled hall capacity calculations.

## Automated Regression Results

| Test suite | Passed |
| --- | --- |
| Backend automated tests | 336 |
| Frontend automated tests | 347 |
| Total | 683 |

Production build completed successfully.
Lint reported zero errors and five warnings.

## Admin Browser Testing

Browser automation was performed using Playwright and Chrome.

The browser test uses the running CineGo application with
simulated seat API responses and real cinema and hall loading.

The test does not modify persistent seat records.

| Scenario | Result |
| --- | --- |
| Admin page loading | Passed |
| Cinema and hall selection | Passed |
| Individual seat creation | Passed |
| Seat details display | Passed |
| Duplicate seat validation | Passed |
| Immutable row and seat number | Passed |
| Seat type modification | Passed |
| Seat deactivation | Passed |
| Seat reactivation | Passed |
| Delete confirmation cancellation | Passed |
| Seat deletion | Passed |

## Capacity Verification

| Operation | Expected | Actual |
| --- | --- | --- |
| Empty test hall | 0 | 0 |
| Create active seat B5 | 1 | 1 |
| Deactivate B5 | 0 | 0 |
| Reactivate B5 | 1 | 1 |
| Delete B5 | 0 | 0 |

## Live API Verification

The hall seat endpoint returned three physical seats,
two active seats and one unavailable seat.

The reported capacity matched the active seat count.

## Browser Test Execution

Test file: frontend/tests/browser/adminSeatCrud.cjs

Requirements:

- Running CineGo application on localhost port 8080
- Google Chrome
- Playwright available to Node.js
- At least one selectable cinema and hall

Run the browser test from the repository root:

    node frontend/tests/browser/adminSeatCrud.cjs

The browser test is separate from the default unit test suite.
Screenshots are written to a temporary evidence directory
unless CINEGO_DAY14_EVIDENCE is configured.

## Test Evidence

Ten browser screenshots were captured during the successful
administrative CRUD verification.

## Remaining Integration Dependencies

- Shared administrator authentication
- Authenticated CRUD testing against persistent storage
- Customer authentication integration
- Booking checkout API integration

The simulated browser results do not establish authenticated
database write behaviour.
