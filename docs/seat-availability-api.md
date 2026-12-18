# CineGo - Seat Availability API

## 1. Overview

This API provides seat availability information for a selected
movie showtime. It identifies available, booked, temporarily held
and unavailable seats.

- Module: Seat Management
- Owner: Member 5
- Branch: feature/seats

## 2. API Endpoint

| Property | Value |
|----------|-------|
| Method | GET |
| Endpoint | /api/seats/availability/:showtimeId |
| Access | Public |
| Response Format | JSON |

## 3. Request Parameter

| Parameter | Type | Required |
|-----------|------|----------|
| showtimeId | MongoDB ObjectId | Yes |

## 4. Example Request

```http
GET /api/seats/availability/507f1f77bcf86cd799439011
```

## 5. Example Success Response

```json
{
    "success": true,
    "message": "Seat availability retrieved successfully",
    "data": [
        {
            "_id": "507f1f77bcf86cd799439012",
            "row": "A",
            "seatNumber": 1,
            "seatType": "standard",
            "status": "active",
            "availability": "available"
        }
    ],
    "showtimeId": "507f1f77bcf86cd799439011",
    "hallId": "507f1f77bcf86cd799439013",
    "totalSeats": 1,
    "availableSeats": 1,
    "bookedSeats": 0,
    "heldSeats": 0,
    "unavailableSeats": 0
}
```

## 6. Seat Availability States

| State | Description |
|-------|-------------|
| available | Seat is available for selection |
| booked | Seat has a booking for the selected showtime |
| held | Seat has an active temporary hold or a protected held reservation |
| unavailable | Physical seat is disabled |

## 7. Validation Rules

- Validate the showtime ID format.
- Verify that the showtime exists.
- Accept only scheduled showtimes.
- Reject showtimes that have already started.
- Validate the associated hall reference.
- Verify that the hall exists and is active.
- Ignore expired temporary holds that are not linked to a booking.
- Treat booking-linked held reservations as held, even when their expiry time has passed.
- Treat held reservations with null or missing expiry timestamps as held.
- Protect booked reservations from automatic expiry cleanup.
- Filter reservations by the selected showtime.
- Exclude private customer and booking information.

## 8. HTTP Response Codes

| Code | Description |
|------|-------------|
| 200 | Seat availability retrieved successfully |
| 400 | Invalid showtime ID |
| 404 | Showtime or hall not found |
| 409 | Showtime or hall is unavailable |
| 500 | Internal server error |

## 9. Example Error Response

```json
{
    "success": false,
    "message": "Showtime not found",
    "errors": []
}
```

## 10. Database Collections

- seats
- seatreservations
- showtimes
- halls

## 11. Testing

The endpoint is tested using Mocha, Supertest and
an isolated MongoDB test database.

Integration tests cover:

- Invalid showtime IDs
- Missing showtimes
- Cancelled showtimes
- Inactive halls
- Expired booking-linked reservations remain held.
- Held reservations with null expiry remain held.
- Held reservations with missing expiry remain held.
- Available seats
- Booked seats
- Active temporary reservations
- Expired reservations
- Unavailable seats
- Bookings belonging to other showtimes

### Run Tests Using Windows CMD

From the project root:

```cmd
set RUN_SEAT_DB_TESTS=1
npm --prefix backend test
```

## 12. Integration Notes

Member 4 provides showtime records and associated hall IDs.

Member 6 uses seat reservation records during booking
confirmation and cancellation.

Seat availability represents the current database state.
Booking confirmation must independently validate seat
availability and prevent duplicate bookings atomically.


## 13. Real-Time Availability Updates

The Seat Management backend supports Socket.IO
notifications for successful seat holds, releases
and automatic expiry cleanup.

Clients can subscribe to a showtime room using
the showtime:join event.

When a seats:updated notification is received,
the frontend should refresh the seat availability
REST endpoint.

Socket.IO notifications do not replace database
validation or booking transaction requirements.

See seat-realtime-api.md for event contracts,
security limits and frontend integration guidance.

Frontend integration and shared booking lifecycle
integration remain pending.