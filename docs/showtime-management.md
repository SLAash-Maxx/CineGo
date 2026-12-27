# Showtime Management (Member 4)

Branch: `feature/showtimes`

## Scope

- Admin create, list, edit and cancel screenings.
- Customer browse future scheduled screenings.
- Filter the admin schedule by Sri Lankan calendar date, movie, hall and status.
- Assign active movies and halls; validate the hall's cinema.
- Enforce movie runtime, positive LKR price, UTC persistence and hall overlap checks.
- Send `showtime:updated` to the relevant Socket.IO room after a committed change.
- Preserve cancelled showtimes as historical records; DELETE is a soft cancellation.

## API

All routes are mounted under `/api/showtimes`.

| Method | Path | Access | Behavior |
|---|---|---|---|
| GET | `/` | Public | Future scheduled showtimes; accepts `movieId`, `hallId`, `date` |
| GET | `/` with `admin=true` | Admin | All matching statuses and dates |
| GET | `/:id` | Public | One showtime |
| GET | `/movie/:movieId` | Public | Future showtimes for a movie |
| GET | `/hall/:hallId` | Public | Future showtimes for a hall |
| POST | `/` | Admin | Create showtime |
| PUT | `/:id` | Admin | Update movie, hall, time or price |
| DELETE | `/:id` | Admin | Cancel; does not physically delete |

Success responses follow `{ success, message, data }`. Errors follow `{ success, message, errors }`.
The admin write routes require `Authorization: Bearer <JWT>` and `JWT_SECRET`.

### Create/update body

```json
{
  "movieId": "MOVIE_OBJECT_ID",
  "hallId": "HALL_OBJECT_ID",
  "startTime": "2027-01-10T10:00:00.000Z",
  "endTime": "2027-01-10T12:00:00.000Z",
  "ticketPrice": 1500
}
```

Dates sent to the API must be ISO-8601 timestamps. The database stores UTC. The UI converts date/time entry and display to `Asia/Colombo` (Sri Lanka). The end time is derived from the selected movie runtime. A one-minute tolerance is allowed for runtime comparison.

## Scheduling rules

- Movie must exist and not be inactive.
- Hall must exist and be active; its cinema must be active when the Cinema model is populated.
- Start time must be in the future and end time must be later.
- Runtime must match the movie's `duration` in minutes.
- Ticket price must be greater than zero.
- For the same hall, an existing non-cancelled showtime conflicts when `existing.startTime < proposed.endTime && existing.endTime > proposed.startTime`.
- Adjacent screenings are permitted.
- A hall-specific schedule-lock document is incremented inside the MongoDB transaction before overlap checking. MongoDB must run as a replica set (as in the project Docker setup). This serializes competing writes to a hall lock document; transaction retry/conflict behavior still needs integration testing under concurrent requests.
- Cancelled records remain in the database. Changes to schedule, movie, hall or price are rejected when non-cancelled bookings reference the showtime.

## Frontend

- Admin: `/admin/showtimes`
- Customer: `/showtimes`
- Seat handover: customer selection links to `/seats?showtimeId=<id>`.
- Admin uses the shared API client and UI Button, Input, Modal and DataTable components.

## Authentication integration note

This branch includes a small JWT adapter so admin endpoints can be exercised before Member 1's auth middleware is merged. Before final integration, replace `backend/middleware/showtimeAuth.js` with the agreed shared authentication and admin-role middleware. The shared middleware must verify token signature, user active status and admin role. The adapter expects a JWT payload with `role: "admin"` (or `user.role: "admin"`) and `JWT_SECRET`.

## Dependencies and integration decisions

- Requires Member 2's Movie model (`Movie`) with `duration`, `status`, `title`, `posterUrl`, `language`.
- Requires Member 3's Hall model (`Hall`) with `cinemaId`, `name`, `status`, and Cinema model (`Cinema`) with `status`, `name`.
- Member 5 consumes the showtime ID and hall ID for seat selection.
- Member 6 must agree cancellation behavior for showtimes with existing bookings. Current behavior preserves the showtime and booking records but permits cancellation; booking/refund notifications are not implemented here.
- Socket clients join `showtime:<showtimeId>` through `showtime:join`; changes emit `showtime:updated` to that room.

## Verification

Run from `backend/`:

```bash
npm test
```

Run from `frontend/`:

```bash
npm run build
```

Also test with the MongoDB replica set and the real Movie, Hall, Cinema, Booking and authentication modules. Unit tests alone do not prove concurrent schedule safety or full end-to-end integration.
