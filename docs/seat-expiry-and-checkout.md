# Seat Expiry Feedback and Checkout Handover

## Module

Member 5 - Seat Management

## Implemented Features

- Reservation countdown feedback
- One-minute reservation warning
- Final fifteen-second urgent warning
- Automatic expiry notification
- Seat selection restoration after expiry
- Countdown synchronization on browser focus
- Checkout handover validation
- Expired reservation protection

## Reservation Feedback Rules

| Remaining Time | Behaviour |
| --- | --- |
| Above 60 seconds | Normal countdown |
| 16 to 60 seconds | Warning message |
| 1 to 15 seconds | Urgent warning |
| 0 seconds | Expiry notification and availability refresh |

## Checkout Integration

The customer seat selection page prepares checkout state
using the validated active seat reservation.

The checkout state contains:

- showtimeId
- seatIds

The checkout handover validates reservation expiry,
showtime identity, seat identifiers and seat count.

Checkout navigation is controlled by the
VITE_SEAT_CHECKOUT_ENABLED environment variable.

Checkout remains disabled by default while the booking
API integration is pending.

The booking backend must independently validate seat
ownership, reservation expiry and authoritative prices.

## Automated Test Results

- Frontend tests executed: 271
- Passed: 271
- Failed: 0
- Production build: Passed
- Lint errors: 0
- Lint warnings: 5 in other modules

## Browser Verification

Playwright browser testing was performed using live
showtime and seat availability APIs with a simulated
twenty-second reservation response.

| Test | Result |
| --- | --- |
| Backend health | Passed |
| Showtime retrieval | Passed |
| Seat availability | Passed |
| Unavailable seat protection | Passed |
| Dynamic ticket pricing | Passed |
| Reservation warning | Passed |
| Urgent warning | Passed |
| Automatic UI expiry | Passed |
| Seat selection restoration | Passed |
| Disabled checkout protection | Passed |

## Evidence

Browser screenshots were captured for the warning,
urgent warning and expired reservation states.

## Remaining Dependencies

- Shared customer authentication integration
- Booking checkout API integration
- Authenticated end-to-end booking verification
