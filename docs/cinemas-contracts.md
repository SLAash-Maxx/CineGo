# Member 3: Cinema & Hall Management — Contracts & Reference Rules

- **Owner:** Member 3
- **Branch:** `feature/cinemas`
- **Frontend Module:** `frontend/src/modules/cinemas/`
- **Primary Collections:** `Cinemas`, `Halls`
- **Baseline References:** `docs/database-schema.md`, `docs/api-contracts.md`, `docs/member-responsibilities.md`

---

## 1. Data Contracts

### 1.1 `Cinemas` Collection
Aligned with `docs/database-schema.md`:

| Field | Type | Required | Validation / Rules |
|---|---|---|---|
| `_id` | `ObjectId` | Auto | Primary key |
| `name` | `String` | Yes | Trimmed, non-empty (2–120 chars) |
| `location` | `String` | Yes | Trimmed, non-empty city/area name (2–100 chars) |
| `address` | `String` | Yes | Trimmed, non-empty street address (5–250 chars) |
| `contactNumber` | `String` | Yes | Trimmed, valid phone format (7–20 chars, digits/spaces/`+`/`-`) |
| `status` | `String` | Yes | Enum: `"active"` \| `"inactive"` (default: `"active"`) |
| `createdAt` | `Date` | Auto | Mongoose timestamps (UTC) |
| `updatedAt` | `Date` | Auto | Mongoose timestamps (UTC) |

### 1.2 `Halls` Collection
Aligned with `docs/database-schema.md`:

| Field | Type | Required | Validation / Rules |
|---|---|---|---|
| `_id` | `ObjectId` | Auto | Primary key |
| `cinemaId` | `ObjectId` | Yes | References `Cinema` (`ref: "Cinema"`); parent cinema must exist and be validated before creation |
| `name` | `String` | Yes | Trimmed, non-empty (1–80 chars) |
| `screenType` | `String` | Yes | Trimmed, non-empty (e.g., `2D`, `3D`, `IMAX`, `Dolby Atmos`, `VIP`) |
| `status` | `String` | Yes | Enum: `"active"` \| `"inactive"` (default: `"active"`) |
| `createdAt` | `Date` | Auto | Mongoose timestamps (UTC) |
| `updatedAt` | `Date` | Auto | Mongoose timestamps (UTC) |

**Capacity Rule:**
- Do **not** store a manual `capacity` field in `Halls`.
- Hall capacity is derived dynamically from active physical seats in the `Seats` collection (Member 5).

---

## 2. REST API Contract

Base path: `/api` (via Express locally at `http://localhost:5000/api` or Nginx at `/api`).

### 2.1 Cinema Endpoints
| Method | Endpoint | Access | Notes |
|---|---|---|---|
| `GET` | `/api/cinemas` | Public | List cinemas (filterable by `status`, `location`, or search query) |
| `GET` | `/api/cinemas/:id` | Public | Get single cinema by valid `ObjectId` |
| `POST` | `/api/cinemas` | Admin | Create a new cinema branch |
| `PUT` | `/api/cinemas/:id` | Admin | Update allowed cinema fields (allowlist only) |
| `DELETE` | `/api/cinemas/:id` | Admin | Safe deactivation (`status: "inactive"`) rather than hard delete |

### 2.2 Hall Endpoints
| Method | Endpoint | Access | Notes |
|---|---|---|---|
| `GET` | `/api/halls` | Public | List halls (filterable by `cinemaId`, `status`, `screenType`) |
| `GET` | `/api/halls/cinema/:cinemaId` | Public | List halls belonging to a specific cinema (**register before `/halls/:id`**) |
| `GET` | `/api/halls/:id` | Public | Get single hall by valid `ObjectId` |
| `POST` | `/api/halls` | Admin | Create a hall after validating that `cinemaId` exists |
| `PUT` | `/api/halls/:id` | Admin | Update allowed hall fields; validate `cinemaId` if changed |
| `DELETE` | `/api/halls/:id` | Admin | Safe deactivation (`status: "inactive"`) rather than hard delete |

### 2.3 Standard Response Envelopes & Status Codes
- **Success:** `{ "success": true, "message": "...", "data": ... }`
- **Error:** `{ "success": false, "message": "...", "errors": [] }`
- **Codes:** `200` OK, `201` Created, `400` Invalid input / ObjectId, `401` Unauthenticated, `403` Unauthorized (non-admin), `404` Not found, `409` Conflict (duplicate hall name within cinema), `500` Server error.

---

## 3. Reference Integrity & Cross-Module Rules

1. **Parent Cinema Validation (Member 3):**
   - Creating or reassigning a hall must validate that `cinemaId` is a valid `ObjectId` and points to an existing (and active) `Cinema` record.
   - Invalid `ObjectId` returns `400`; non-existent cinema returns `404`.
2. **Hall Name Uniqueness (Proposed Team Agreement):**
   - Enforce a compound unique index on `{ cinemaId: 1, name: 1 }` so two halls inside the same cinema branch cannot share the exact same name. Return `409 Conflict` on duplicate.
3. **Downstream Consumers (Members 4 & 5):**
   - **Member 4 (Showtimes)** references `hallId` when scheduling showtimes.
   - **Member 5 (Seats)** references `hallId` when creating physical seats and computing hall capacity.
4. **Safe Deactivation Policy:**
   - Preserve historical showtimes, seats, and bookings by deactivating cinemas/halls (`status: "inactive"`) on `DELETE` instead of removing documents from MongoDB.
   - Do not hard-delete halls that have associated seats or showtimes.
5. **Authentication & Authorization Dependency (Member 1):**
   - Admin write routes (`POST`, `PUT`, `DELETE`) require Member 1's shared JWT verification and admin role middleware (`Authorization: Bearer <JWT>`).
   - Until Member 1 merges the shared middleware into `develop`, endpoints will be structured cleanly so the middleware can be attached without rewriting controller logic.

---

## 4. Open Decisions & Resolution Log

- [x] Compound unique index `{ cinemaId: 1, name: 1 }` enforced on `Halls` (`409 Conflict` on duplicates within the same cinema).
- [x] `screenType` kept as a validated trimmed string (2–50 chars) with UI suggestions (`2D`, `3D`, `IMAX`, `Dolby Atmos`, `VIP`).
- [x] Integrated Member 1's shared `requireAuth` and `requireRole("admin")` middleware (`backend/middleware/auth.js`) with `req.user = { id, role }`.
- [x] `GET /api/cinemas` and `GET /api/halls` support `?status=active|inactive|all`; customer pages explicitly request `?status=active` while admin pages default to `all`.

---

## 5. Week 1 Handover — Published Sample Cinema & Hall IDs

To unblock **Member 4 (Showtime Management)** and **Member 5 (Seat Management)**, fictional seed data with deterministic `ObjectId`s is provided in `backend/seeds/cinemasSeed.js`.

### 5.1 Sample Cinemas
| Cinema `_id` | Name | Location | Status |
|---|---|---|---|
| `65f100000000000000000101` | CineGo Colombo Central | Colombo | `active` |
| `65f100000000000000000102` | CineGo Kandy Hills | Kandy | `active` |
| `65f100000000000000000103` | CineGo Galle Fort | Galle | `active` |

### 5.2 Sample Halls (for Showtimes & Seats Integration)
| Hall `_id` (`hallId`) | Parent `cinemaId` | Name | Screen Type | Status |
|---|---|---|---|---|
| `65f200000000000000000201` | `65f100000000000000000101` | Hall 1 | IMAX | `active` |
| `65f200000000000000000202` | `65f100000000000000000101` | Hall 2 | Dolby Atmos | `active` |
| `65f200000000000000000203` | `65f100000000000000000102` | Hall 1 | 3D | `active` |
| `65f200000000000000000204` | `65f100000000000000000102` | Gold Lounge | VIP | `active` |
| `65f200000000000000000205` | `65f100000000000000000103` | Hall 1 | 2D | `active` |

### 5.3 How to Seed Locally
Ensure MongoDB is running (`docker compose up -d mongodb`) and `backend/.env` is configured, then run:

```powershell
cd backend
node seeds/cinemasSeed.js
```

The script uses idempotent `$setOnInsert` upserts, so it is safe to re-run without overwriting existing records.

---

## 6. Phase 2 Cross-Module Integration Summary

1. **Member 1 (User & Auth Integration):**
   - All write routes (`POST`, `PUT`, `DELETE` on `/api/cinemas` and `/api/halls`) are protected by `requireAuth` and `requireRole("admin")` from `backend/middleware/auth.js`.
   - Public `GET` endpoints remain accessible without authentication.
   - `frontend/src/modules/cinemas/services/cinemaService.js` sends `Authorization: Bearer <token>` via the shared Axios client (with `cinego_token` fallback).
   - Verified with automated `401` (missing/invalid/inactive token) and `403` (customer role) integration tests in `backend/tests/integration/cinemaHall.integration.test.js`.
2. **Member 5 (Seat-Derived Hall Capacity):**
   - `backend/services/hallCapacityService.js` aggregates `status: "active"` physical seats from `backend/models/Seat.js` grouped by `hallId`.
   - `GET /api/halls`, `GET /api/halls/cinema/:cinemaId`, and `GET /api/halls/:id` dynamically attach `capacity` (defaulting to `0` if no active seats exist) without storing a manual `capacity` field in the `Halls` collection.
   - Verified with automated unit and API tests in `backend/tests/unit/hallCapacity.service.test.js`.
3. **Member 4 (Customer Cinema-to-Showtime Navigation):**
   - `CustomerCinemasPage.jsx` links branches to `/showtimes?cinemaId=<id>` and individual halls to `/showtimes?cinemaId=<id>&hallId=<id>` via `buildShowtimesUrl` (tested in `frontend/tests/unit/cinemaHelpers.test.js`).
