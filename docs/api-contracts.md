# CineGo API Contracts

## 1. Common API Configuration

- Architecture: REST API
- Backend: Node.js + Express
- Base URL: http://localhost:5000/api
- Data Format: JSON
- Authentication: JWT
- Real-time Communication: Socket.IO
- Currency: LKR

## 2. Authentication and User Management

Owner: Member 1

| Method | Endpoint | Access |
|--------|----------|--------|
| POST | /auth/register | Public |
| POST | /auth/login | Public |
| GET | /users/me | Authenticated |
| PUT | /users/me | Authenticated |
| GET | /users | Admin |
| POST | /users | Admin |
| GET | /users/:id | Admin |
| PUT | /users/:id | Admin |
| DELETE | /users/:id | Admin |

## 3. Movie Management

Owner: Member 2

| Method | Endpoint | Access |
|--------|----------|--------|
| GET | /movies | Public |
| GET | /movies/:id | Public |
| POST | /movies | Admin |
| PUT | /movies/:id | Admin |
| DELETE | /movies/:id | Admin |

## 4. Cinema and Hall Management

Owner: Member 3

| Method | Endpoint | Access |
|--------|----------|--------|
| GET | /cinemas | Public |
| GET | /cinemas/:id | Public |
| POST | /cinemas | Admin |
| PUT | /cinemas/:id | Admin |
| DELETE | /cinemas/:id | Admin |
| GET | /halls | Public |
| GET | /halls/:id | Public |
| GET | /halls/cinema/:cinemaId | Public |
| POST | /halls | Admin |
| PUT | /halls/:id | Admin |
| DELETE | /halls/:id | Admin |

## 5. Showtime Management

Owner: Member 4

| Method | Endpoint | Access |
|--------|----------|--------|
| GET | /showtimes | Public |
| GET | /showtimes/:id | Public |
| GET | /showtimes/movie/:movieId | Public |
| GET | /showtimes/hall/:hallId | Public |
| POST | /showtimes | Admin |
| PUT | /showtimes/:id | Admin |
| DELETE | /showtimes/:id | Admin |

## 6. Seat Management

Owner: Member 5

| Method | Endpoint | Access |
|--------|----------|--------|
| GET | /seats/hall/:hallId | Public |
| GET | /seats/availability/:showtimeId | Public |
| GET | /seats/:id | Admin |
| POST | /seats | Admin |
| PUT | /seats/:id | Admin |
| DELETE | /seats/:id | Admin |
| POST | /seats/hold | Authenticated |
| POST | /seats/release | Authenticated |

## 7. Booking Management

Owner: Member 6

| Method | Endpoint | Access |
|--------|----------|--------|
| POST | /bookings | Authenticated |
| GET | /bookings/my | Authenticated |
| GET | /bookings/:id | Owner or Admin |
| PATCH | /bookings/:id/cancel | Owner or Admin |
| GET | /bookings/:id/ticket | Owner or Admin |
| POST | /bookings/ticket/verify | Admin |
| PATCH | /bookings/ticket/check-in | Admin |
| GET | /bookings | Admin |
| PUT | /bookings/:id | Admin |
| DELETE | /bookings/:id | Admin |

## 8. Common Success Response

```json
{
    "success": true,
    "message": "Operation successful",
    "data": {}
}
```

## 9. Common Error Response

```json
{
    "success": false,
    "message": "Operation failed",
    "errors": []
}
```

## 10. HTTP Status Codes

- 200: Success
- 201: Created
- 400: Invalid request
- 401: Authentication required
- 403: Access denied
- 404: Resource not found
- 409: Resource conflict
- 500: Internal server error

## 11. Authentication Header

Protected API requests must include:

Authorization: Bearer <JWT_TOKEN>

The backend must validate the token,
user status, role and resource ownership.

## 12. Booking Request Contract

POST /api/bookings

```json
{
    "showtimeId": "SHOWTIME_OBJECT_ID",
    "seatIds": [
        "SEAT_OBJECT_ID_1",
        "SEAT_OBJECT_ID_2"
    ]
}
```

The backend must:

- Identify the user from the JWT.
- Validate the showtime and selected seats.
- Calculate the total price on the server.
- Verify seat availability.
- Prevent duplicate bookings atomically.
- Generate a unique booking reference.
- Use simulated payments only.

## 13. Socket.IO Events

Client to Server:

- showtime:join
- showtime:leave

Server to Client:

- seats:updated
- booking:created
- booking:cancelled
- booking:checkedIn
- showtime:updated

Seat availability updates must be
broadcast to the relevant showtime room.

Private booking information must only
be sent to authorized users or admins.

## 14. Common Development Rules

1. Use JSON for all API responses.
2. Validate all incoming requests.
3. Never return password hashes.
4. Never trust client-provided prices.
5. Never trust client-provided user roles.
6. Use server-side authorization.
7. Use consistent error responses.
8. Preserve confirmed booking history.
9. Coordinate breaking API changes.
10. Test all CRUD operations.
11. Broadcast updates after successful database writes.
12. Register specific routes before dynamic ID routes.
13. Release expired seat holds safely.
14. Prevent deletion of referenced records.

## Auth Decisions (Member 1)
- Token: JWT, expires in 1 day, sent as `Authorization: Bearer <token>`
- Roles: customer, admin (public registration is always customer)
- req.user: { id, role }
- Middleware: requireAuth, requireRole("admin")
- Logout: client deletes the token

## Auth and Users API (Member 1)

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | /api/auth/register | public | Create a customer account |
| POST | /api/auth/login | public | Returns `{ token, user }` |
| GET | /api/users/me | logged in | Own profile |
| PUT | /api/users/me | logged in | Update `name`, `phone` only |
| GET | /api/users | admin | List users, 10 per page. Optional `q` (name or email), `role`, `status`, `page`. Returns `{ users, total, page, pages }` |
| POST | /api/users | admin | Create a user |
| GET, PUT, DELETE | /api/users/:id | admin | Read, edit or deactivate |

Send `Authorization: Bearer <token>` on protected routes.

Protecting a route:
```js
const { requireAuth, requireRole } = require("../middleware/auth");
router.post("/", requireAuth, requireRole("admin"), handler);
```
`req.user` is `{ id, role }`. Responses use the shared `{ success, message, data }` shape.
Errors: 400 invalid input, 401 not logged in, 403 wrong role, 409 duplicate email.

## 15. Showtime Management Details (Member 4)

See [showtime-management.md](./showtime-management.md) for request fields, query filters, UTC/Sri Lanka time handling, overlap rules, cancellation semantics and integration dependencies.

Showtime writes use the admin JWT contract. `DELETE /showtimes/:id` is a soft cancellation and preserves historical references. It does not physically remove the record.

## 16. QR Code Digital Tickets & Check-In Verification

### Digital Ticket Retrieval

`GET /api/bookings/:id/ticket` (Owner or Admin)

Returns `{ success: true, message, data }` where `data` includes:
- `bookingId`, `bookingReference`, `bookingStatus`, `paymentStatus`
- `qrToken`: HMAC-SHA256 signed token (`CINEGO.<bookingReference>.<24-char-hex-hmac>`)
- `checkInStatus`: `"not_checked_in"` | `"checked_in"`
- `checkedInAt`: ISO timestamp or `null`
- `checkedInBy`: Admin user ObjectId string or `null`
- `customerName`, `customerEmail`, `movieTitle`, `cinemaName`, `hallName`, `startTime`, `seats`, `totalAmount`, `currency`

### Ticket Verification (Admin)

`POST /api/bookings/ticket/verify` (Admin)

Request body: `{ "qrToken": "CINEGO.CG-...<sig>" }` or `{ "bookingReference": "CG-..." }`

Response 200:
```json
{
    "success": true,
    "message": "Ticket is valid and ready for check-in",
    "data": {
        "valid": true,
        "canCheckIn": true,
        "reason": "Ticket is valid and ready for check-in",
        "ticket": {
            "bookingId": "...",
            "bookingReference": "CG-...",
            "bookingStatus": "confirmed",
            "paymentStatus": "paid",
            "checkInStatus": "not_checked_in",
            "checkedInAt": null,
            "customerName": "...",
            "customerEmail": "...",
            "movieTitle": "...",
            "cinemaName": "...",
            "hallName": "...",
            "startTime": "...",
            "seats": ["A1", "A2"],
            "totalAmount": 3000
        }
    }
}
```
Errors: `400` invalid/tampered QR token or missing input, `401` unauthenticated, `403` non-admin, `404` ticket not found.

### Ticket Check-In (Admin)

`PATCH /api/bookings/ticket/check-in` (Admin)

Request body: `{ "qrToken": "CINEGO.CG-...<sig>" }` or `{ "bookingReference": "CG-..." }`

Atomically marks a confirmed and paid booking as `checkInStatus: "checked_in"` (setting `checkedInAt` and `checkedInBy`) only when currently `"not_checked_in"`, preventing duplicate entry. Emits Socket.IO event `booking:checkedIn` when `io` is available.

Response 200: `{ "success": true, "message": "Ticket checked in successfully", "data": { "ticket": { ... } } }`

Errors: `400` invalid/tampered token or cancelled/unpaid booking, `401` unauthenticated, `403` non-admin, `404` ticket not found, `409` already checked in.

## 17. Movie Management Details & Seeding (Member 2)

### Catalog Query Parameters & Validation

- `GET /api/movies` supports catalog filtering and sorting via query parameters (`search`, `genre`, `language`, `status`, `sort`).
- Allowed `status` values: `"now_showing"` and `"coming_soon"`.
- `posterUrl` and `trailerUrl` require valid `http://` or `https://` URLs (validated in `backend/controllers/movieController.js`).
- Admin write operations (`POST /api/movies`, `PUT /api/movies/:id`, `DELETE /api/movies/:id`) require an authenticated Admin JWT (`Authorization: Bearer <token>`).

### Sample Data & Idempotent Seeding

- Dataset: `backend/seeds/movieSamples.json` (7 movies with verified TMDB `w500` poster URLs covering both `now_showing` and `coming_soon` statuses, using deterministic ObjectIds `675f10000000000000000101`–`675f10000000000000000107`).
- Run command (from repo root): `node backend/seeds/moviesSeed.js`
- Behavior: Executes idempotent, schema-validated MongoDB upserts (`upsert: true`, `runValidators: true`) so repeated runs update records in place without duplicates.
- Unit tests: `backend/tests/unit/movies.seed.test.js` validates ObjectId uniqueness, Mongoose schema compliance, HTTPS URLs, status coverage, and upsert calls.
