# Showtime Management (Member 4)

Branch: `feature/showtimes`

## Scope

- Admin create, bulk-schedule, list, edit, duplicate, complete, sync-completed and cancel screenings.
- Admin schedule summary statistics (`scheduled`, `todayScheduled`, `completed`, `cancelled`, `pastPendingCompletion`, `averageTicketPrice`).
- Customer browse future scheduled screenings with interactive date tabs, cinema/hall/language/format filters, sorting, and live Socket.IO updates.
- Filter the admin schedule by Sri Lankan calendar date, movie, hall, cinema, status, price range, and sort order.
- Assign active movies and halls; validate the hall's cinema.
- Enforce movie runtime, positive LKR price, UTC persistence and hall overlap checks.
- Register Socket.IO room handlers (`showtime:join`, `showtime:leave`, `showtimes:subscribe`, `showtimes:unsubscribe`) and emit `showtime:updated` after committed changes.
- Preserve cancelled showtimes as historical records; DELETE is a soft cancellation.

## API

All routes are mounted under `/api/showtimes`.

| Method | Path | Access | Behavior |
|---|---|---|---|
| GET | `/` | Public | Future scheduled showtimes; accepts `movieId`, `hallId`, `cinemaId`, `date`, `minPrice`, `maxPrice`, `sort` (`startTime`, `-startTime`, `ticketPrice`, `-ticketPrice`) |
| GET | `/` with `admin=true` | Admin | All matching statuses and dates |
| GET | `/stats` | Admin | Schedule summary counts and average scheduled ticket price |
| GET | `/:id` | Public | One showtime |
| GET | `/movie/:movieId` | Public | Future showtimes for a movie |
| GET | `/hall/:hallId` | Public | Future showtimes for a hall |
| POST | `/` | Admin | Create single showtime |
| POST | `/bulk` | Admin | Atomically create up to 50 showtimes for one movie & hall with internal and hall-level overlap checks |
| POST | `/sync-completed` | Admin | Transition all past `scheduled` showtimes (`endTime <= now`) to `completed` |
| PATCH | `/:id/complete` | Admin | Mark an ended `scheduled` showtime as `completed` |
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

### Bulk create body (`POST /api/showtimes/bulk`)

```json
{
  "movieId": "MOVIE_OBJECT_ID",
  "hallId": "HALL_OBJECT_ID",
  "ticketPrice": 1500,
  "startTimes": [
    "2027-01-10T05:00:00.000Z",
    "2027-01-10T09:00:00.000Z",
    "2027-01-11T05:00:00.000Z"
  ]
}
```

Dates sent to the API must be ISO-8601 timestamps. The database stores UTC. The UI converts date/time entry and display to `Asia/Colombo` (Sri Lanka). For single creation/updates, the end time is derived from the selected movie runtime with a one-minute tolerance. For bulk creation, `endTime` is computed automatically from `movie.duration`.

## Scheduling rules

- Movie must exist and not be inactive.
- Hall must exist and be active; its cinema must be active when the Cinema model is populated.
- Start time must be in the future and end time must be later. Showtimes that have already started cannot be edited.
- Runtime must match the movie's `duration` in minutes.
- Ticket price must be a finite positive number (booleans, blanks, and non-positive values are rejected).
- ObjectId path/query/body parameters must be strict 24-character hex strings.
- For the same hall, an existing non-cancelled showtime conflicts when `existing.startTime < proposed.endTime && existing.endTime > proposed.startTime`.
- Adjacent screenings are permitted.
- A hall-specific schedule-lock document is incremented inside the MongoDB transaction before overlap checking. MongoDB must run as a replica set (as in the project Docker setup).
- Cancelled records remain in the database. Changes to schedule, movie, hall or price are rejected when non-cancelled bookings reference the showtime.
- Public queries always enforce `status: "scheduled"` and `startTime >= now` (even when `date` or `status` query params are supplied).

## Socket.IO Events

Registered in `backend/sockets/showtimeSocket.js`:

- Client → Server: `showtime:join` (`showtimeId`), `showtime:leave` (`showtimeId`), `showtimes:subscribe`, `showtimes:unsubscribe`
- Server → Client: `showtime:updated` emitted to `showtime:<showtimeId>` and `showtimes:schedule` on `created`, `bulk_created`, `updated`, `completed`, `synced_completed`, and `cancelled`.

## Frontend

- Admin: `/admin/showtimes` (KPI summary cards, filters + sort, single create/edit, duplicate +1 day, bulk scheduler, mark completed / sync completed, cancel, live updates)
- Customer: `/showtimes` (date pill strip, cinema/hall/language/format filters, sort, live schedule badge, seat handover link `/seats?showtimeId=<id>`)

## Authentication integration note

This branch includes a small JWT adapter so admin endpoints can be exercised before Member 1's auth middleware is merged. Before final integration, replace `backend/middleware/showtimeAuth.js` with the agreed shared authentication and admin-role middleware.

## Verification

Run from `backend/`:

```bash
npx mocha tests/unit/showtimeValidation.test.js tests/integration/showtimeAuth.test.js
```

Run from `frontend/`:

```bash
node --test tests/unit/showtimeFormat.test.js tests/unit/showtimeService.test.js
npm run build
```
