# Member 3: Cinema & Hall Management — REST API Reference

- **Base URL:** `http://localhost:5000/api` (local) | `/api` (via Nginx / Docker Compose)
- **Authentication Header (Admin Writes):** `Authorization: Bearer <JWT_TOKEN>`
- **Content-Type:** `application/json`
- **Source Files:**
  - `backend/routes/cinemaRoutes.js`, `backend/controllers/cinemaController.js`, `backend/models/Cinema.js`
  - `backend/routes/hallRoutes.js`, `backend/controllers/hallController.js`, `backend/models/Hall.js`
  - `backend/services/hallCapacityService.js`

---

## 1. Standard Response Envelopes

### Success
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {}
}
```

### Error
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "name", "message": "Cinema name is required" }
  ]
}
```

---

## 2. Cinema Endpoints (`/api/cinemas`)

### 2.1 `GET /api/cinemas` (Public)
List cinema branches with optional filtering.

- **Query Parameters:**
  - `status` — `active` | `inactive` | `all` (invalid value returns `400`)
  - `location` — case-insensitive partial match (regex-escaped)
  - `search` — case-insensitive match across `name`, `location`, and `address`
- **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Cinemas fetched successfully",
  "data": [
    {
      "_id": "65f100000000000000000101",
      "name": "CineGo Colombo Central",
      "location": "Colombo",
      "address": "120 Lotus Tower Avenue, Colombo 02",
      "contactNumber": "+94 11 555 0101",
      "status": "active",
      "createdAt": "2026-12-19T09:20:00.000Z",
      "updatedAt": "2026-12-19T09:20:00.000Z"
    }
  ]
}
```

### 2.2 `GET /api/cinemas/:id` (Public)
Fetch a single cinema branch by MongoDB `ObjectId`.

- **Responses:** `200 OK` | `400 Invalid cinema ID` | `404 Cinema not found`

### 2.3 `POST /api/cinemas` (Admin — `requireAuth`, `requireRole("admin")`)
Create a new cinema branch using explicit field allowlisting (`name`, `location`, `address`, `contactNumber`, `status`).

- **Request Body:**
```json
{
  "name": "CineGo Negombo",
  "location": "Negombo",
  "address": "45 Beach Road, Negombo",
  "contactNumber": "+94 31 555 0104",
  "status": "active"
}
```
- **Responses:** `201 Created` | `400 Validation failed` | `401 Login required` | `403 Access denied`

### 2.4 `PUT /api/cinemas/:id` (Admin — `requireAuth`, `requireRole("admin")`)
Update one or more allowlisted fields on an existing cinema branch.

- **Responses:** `200 OK` | `400 Invalid cinema ID / Validation failed / No valid fields` | `401` | `403` | `404 Cinema not found`

### 2.5 `DELETE /api/cinemas/:id` (Admin — `requireAuth`, `requireRole("admin")`)
Safely deactivate a cinema branch (`status: "inactive"`) instead of hard deleting, preserving historical halls, showtimes, and bookings. Idempotent if already inactive.

- **Responses:** `200 OK` | `400 Invalid cinema ID` | `401` | `403` | `404 Cinema not found`

---

## 3. Hall Endpoints (`/api/halls`)

> **Capacity Rule:** `Halls` does **not** store a manual `capacity` field. All Hall `GET` endpoints dynamically attach `capacity` by aggregating active physical seats (`status: "active"`) from Member 5's `Seats` collection via `hallCapacityService.js`.

### 3.1 `GET /api/halls` (Public)
List halls with optional filters (`cinemaId`, `status`, `screenType`, `search`).

- **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Halls fetched successfully",
  "data": [
    {
      "_id": "65f200000000000000000201",
      "cinemaId": "65f100000000000000000101",
      "name": "Hall 1",
      "screenType": "IMAX",
      "status": "active",
      "capacity": 96
    }
  ]
}
```

### 3.2 `GET /api/halls/cinema/:cinemaId` (Public)
List halls belonging to a specific cinema branch (registered before `/:id`). Supports optional `?status=active|inactive|all`.

- **Responses:** `200 OK` | `400 Invalid cinema ID / status` | `404 Cinema not found`

### 3.3 `GET /api/halls/:id` (Public)
Fetch a single hall with its seat-derived `capacity`.

- **Responses:** `200 OK` | `400 Invalid hall ID` | `404 Hall not found`

### 3.4 `POST /api/halls` (Admin — `requireAuth`, `requireRole("admin")`)
Create a new hall under an **existing active** cinema branch. Enforces unique `{ cinemaId, name }` index and ignores any manual `capacity` field.

- **Request Body:**
```json
{
  "cinemaId": "65f100000000000000000101",
  "name": "Hall 3",
  "screenType": "Dolby Atmos",
  "status": "active"
}
```
- **Responses:** `201 Created` | `400 Invalid cinemaId / Parent cinema is inactive / Validation failed` | `401` | `403` | `404 Parent cinema not found` | `409 A hall with this name already exists in this cinema`

### 3.5 `PUT /api/halls/:id` (Admin — `requireAuth`, `requireRole("admin")`)
Update allowlisted hall fields (`cinemaId`, `name`, `screenType`, `status`). Validates parent cinema if `cinemaId` changes and enforces `{ cinemaId, name }` uniqueness.

- **Responses:** `200 OK` | `400` | `401` | `403` | `404` | `409 Conflict`

### 3.6 `DELETE /api/halls/:id` (Admin — `requireAuth`, `requireRole("admin")`)
Safely deactivate a hall (`status: "inactive"`) instead of hard deleting, preserving physical seats, showtimes, and booking history. Idempotent if already inactive.

- **Responses:** `200 OK` | `400 Invalid hall ID` | `401` | `403` | `404 Hall not found`
