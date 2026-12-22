# Customer Seat Management Implementation

## Module ownership

Member 5 - Seat Management

## Implemented functionality

- Customer seat selection interface
- Showtime-based seat availability
- Standard and premium seat visualization
- Selected, booked, held and unavailable seat states
- Dynamic ticket pricing and total calculation
- Real-time availability updates
- Temporary seat reservations
- Five-minute countdown timer
- Reservation cancellation
- Checkout data preparation and validation

## Customer routes

- /seats?showtimeId={showtimeId}
- /seats/{showtimeId}

## API integration

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /api/seats/availability/:showtimeId | Retrieve availability |
| POST | /api/seats/hold | Reserve selected seats |
| POST | /api/seats/release | Release reserved seats |
| GET | /api/showtimes/:id | Retrieve showtime details |

## Checkout handover

The seatCheckout utility prepares the following router state.

```json
{
    "showtimeId": "65f400000000000000000401",
    "seatIds": [
        "65f500000000000000000501",
        "65f500000000000000000502"
    ]
}
```

The identifiers above are illustrative test values.

The booking module receives the selection through location.state.

The booking backend must independently verify reservation
ownership, expiry, availability and authoritative ticket pricing.

Checkout navigation remains disabled pending booking API integration.

## Integration testing

Authenticated tests were conducted using a temporary local
Docker integration environment with authentication and movie
dependencies supplied from their respective feature branches.

| Test | Result |
| --- | --- |
| Customer registration and login | Passed |
| Two-seat reservation | Passed |
| Five-minute hold duration | Passed |
| Reservation conflict returns HTTP 409 | Passed |
| Cross-customer release prevention | Passed |
| Owner reservation cancellation | Passed |
| Availability restoration after cancellation | Passed |
| Browser seat selection | Passed |
| Unavailable seat disabled | Passed |
| Two tickets at LKR 1500 total LKR 3000 | Passed |
| Countdown decreases from 05:00 to 04:57 | Passed |
| Browser cancellation | Passed |

The expiry UI was observed returning held seats to available.

Browser automation supplied an authenticated test token to
reservation requests. The normal frontend login flow remains
an integration dependency.

## Remaining dependencies

- Shared authentication integration
- Permanent Movie model integration
- Booking checkout API integration
- End-to-end booking confirmation testing

## Testing evidence

Browser screenshots were captured for seat selection,
active countdown and reservation cancellation.
