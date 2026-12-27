# CineGo - Booking Management Contracts

## 1. Module Overview

The Booking Management module is responsible for managing customer cinema ticket bookings, booking history, simulated payments, digital tickets and administrative booking operations.

**Assigned Member:** Member 6  
**Development Branch:** `feature/bookings`  
**Target Completion:** 2 January 2027

## 2. Technologies

- React
- JavaScript
- Node.js
- Express.js
- MongoDB
- Mongoose
- Socket.IO
- JWT Authentication
- Mocha and Supertest
- Docker
- GitHub Actions

## 3. Functional Requirements

### Customer Features

- View selected movie and showtime information.
- View selected seats.
- Display the total booking amount.
- Complete simulated payments.
- Receive booking confirmation.
- View digital cinema tickets.
- View personal booking history.
- Cancel eligible bookings.

### Administrator Features

- View all bookings.
- Create and update bookings.
- Search and filter bookings.
- Cancel bookings.
- Manage payment statuses.
- Manage booking statuses.
- View booking statistics.
- Delete eligible bookings according to the agreed data retention policy.

## 4. Database Schema

**Collection:** `bookings`

| Field | Type | Constraint |
|---|---|---|
| bookingReference | String | Required, unique |
| userId | ObjectId | Required, User reference |
| showtimeId | ObjectId | Required, Showtime reference |
| seatIds | ObjectId Array | Required, Seat references |
| totalAmount | Number | Required, non-negative |
| paymentStatus | String | Valid enum value |
| bookingStatus | String | Valid enum value |
| createdAt | Date | Automatically generated |
| updatedAt | Date | Automatically updated |

### Payment Status

- pending
- paid
- failed
- refunded

### Booking Status

- pending
- confirmed
- cancelled

Booking references are generated using UUIDs with the `CG-` prefix.

## 5. REST API Contracts

**Base Path:** `/api/bookings`

| Method | Endpoint | Access |
|---|---|---|
| POST | / | Authenticated user |
| GET | /my | Authenticated user |
| GET | /:id | Owner or administrator |
| GET | / | Administrator |
| PUT | /:id | Administrator |
| PATCH | /:id/cancel | Owner or administrator |
| DELETE | /:id | Administrator |
| GET | /:id/ticket | Owner or administrator |

### Booking Creation Request

```json
{
  "showtimeId": "valid_showtime_object_id",
  "seatIds": [
    "valid_seat_object_id"
  ]
}
```

The authenticated user identity and total booking amount must be determined by the backend.

## 6. Validation Rules

- Showtime IDs must be valid MongoDB ObjectIds.
- Seat IDs must be valid MongoDB ObjectIds.
- At least one seat must be selected.
- Duplicate seat IDs are not permitted.
- Selected seats must belong to the correct cinema hall.
- Selected seats must be available for the requested showtime.
- Booking amounts must be calculated on the server.
- Invalid payment and booking statuses must be rejected.
- Customers must not access bookings belonging to other users.

## 7. Module Integration

### User Management

- Provides authenticated user identity.
- Provides administrator authorization.
- Provides customer account information.

### Movie Management

- Provides movie information for booking summaries and digital tickets.

### Cinema and Hall Management

- Provides cinema location and hall information.

### Showtime Management

- Provides showtime identifiers.
- Provides screening dates and times.
- Provides ticket prices and screening availability.

### Seat Management

- Provides selected seat identifiers.
- Provides showtime-specific seat availability.
- Coordinates temporary seat holds and reservation release.
- Prevents multiple customers from booking the same seat.

## 8. Concurrency and Transactions

MongoDB transactions will be used to coordinate booking creation and seat reservation updates.

The shared seat reservation collection must enforce a unique combination of `showtimeId` and `seatId`.

Booking confirmation must only occur after successful database operations.

Failed transactions must not leave partially completed bookings or reservations.

## 9. Real-Time Communication

Socket.IO will support real-time seat availability updates.

Planned events:

- `showtime:join`
- `showtime:leave`
- `seats:updated`
- `booking:created`
- `booking:cancelled`

Events must be emitted after successful database operations. Private customer information must not be exposed to unauthorized clients.

## 10. Security Requirements

- JWT authentication.
- Role-based authorization.
- Server-side input validation.
- Booking ownership verification.
- Server-side price calculation.
- Secure environment variable management.
- Protection against duplicate bookings.

Real payment card information will not be collected or stored.

## 11. Testing Strategy

- Request validation unit tests.
- Mongoose schema validation tests.
- REST API integration tests.
- Authentication and authorization tests.
- Booking cancellation tests.
- Duplicate booking tests.
- Concurrent booking tests.
- Socket.IO integration tests.
- Docker environment testing.
- GitHub Actions automated checks.

## 12. Current Development Status

### Completed as of 13 December 2026

- Booking module folder structure.
- Initial request validation.
- Request validation unit tests.
- Mongoose Booking model.
- Booking reference generation.
- Booking and payment status validation.
- Booking model unit tests.

### Pending Implementation

- Booking REST APIs.
- Customer booking interfaces.
- Administrator booking interfaces.
- Authentication integration.
- Seat reservation transactions.
- Real-time communication.
- End-to-end testing.

## 13. Open Team Decisions

- Authentication middleware names and interfaces.
- Seat hold duration and expiration rules.
- Shared seat reservation model ownership.
- Booking cancellation and simulated refund policy.
- Administrative booking creation workflow.
- Booking deletion and historical data retention policy.
- Final Socket.IO event payloads.

These decisions must be coordinated with the relevant team members before final integration.

## 14. Git Workflow

All Booking Management development must take place on `feature/bookings`.

- Create meaningful daily commits.
- Push completed work to GitHub.
- Verify automated CI checks.
- Submit milestone pull requests to `develop`.
- Obtain code review before merging.
- Do not push directly to `main`.
- Preserve individual development commit history.