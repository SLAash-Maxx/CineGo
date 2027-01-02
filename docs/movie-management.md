# Movie Management Module (Member 2)

This document describes the architecture, API contracts, frontend routes, UI styling, and verification coverage for the CineGo Movie Management module (`feature/movies`).

## 1. Scope & Responsibilities
- Manage movie catalog records across `coming_soon`, `now_showing`, and `inactive` lifecycles.
- Provide public browsing, filtering, sorting, and detail views for customers.
- Restrict create, update, and soft-deactivation operations to authenticated administrators.
- Preserve historical showtime and booking integrity by using soft-deactivation (`status: "inactive"`) instead of permanent deletion.

---

## 2. Data Model (`Movie`)

| Field | Type | Constraints |
| :--- | :--- | :--- |
| `title` | `String` | Required, trimmed, max 200 characters |
| `description` | `String` | Required, trimmed, max 2000 characters |
| `genre` | `String[]` | Required, at least 1 non-empty genre |
| `duration` | `Number` | Required, integer between `1` and `600` (minutes) |
| `language` | `String` | Required, trimmed, max 100 characters |
| `releaseDate` | `Date` | Required |
| `posterUrl` | `String` | Optional, must be `http://` or `https://` |
| `trailerUrl` | `String` | Optional, must be `http://` or `https://` |
| `status` | `String` | Enum: `coming_soon`, `now_showing`, `inactive` (default: `coming_soon`) |

---

## 3. Backend API Endpoints

Base path: `/api/movies`

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/movies` | Public | Lists movies with optional `status`, `genre`, `search`, and `includeInactive` query filters. |
| `GET` | `/api/movies/:id` | Public | Returns full movie details by MongoDB ObjectId (`400` on invalid ID, `404` if not found). |
| `POST` | `/api/movies` | Admin (`Bearer` JWT) | Validates payload and creates a new movie (`201`). |
| `PUT` | `/api/movies/:id` | Admin (`Bearer` JWT) | Validates ObjectId and payload, then updates movie fields (`200`). |
| `DELETE` | `/api/movies/:id` | Admin (`Bearer` JWT) | Soft-deactivates the movie by setting `status: "inactive"` (`200`). |

### Authorization Rules
- Missing or invalid JWT returns `401 Unauthorized`.
- Authenticated non-admin users (e.g., `customer`) receive `403 Forbidden` on `POST`, `PUT`, and `DELETE`.

---

## 4. Frontend Implementation

### Service & Utility Layer
- `frontend/src/modules/movies/services/movieApiClient.js` - Injectable API service factory (`createMovieService`), auth token header resolver (`token`, `cinego_token`, `authToken` priority), query sanitizer (`buildMovieQueryParams`), URL ID encoding, and `AbortSignal` forwarding.
- `frontend/src/modules/movies/services/movieService.js` - Wires `createMovieService` with the shared Axios instance (`src/services/api.js`).
- `frontend/src/modules/movies/utils/movieUtils.js` - Shared form parsing/validation, `formatDuration` (`2h 18m`), `Asia/Colombo` date formatting, title initials fallback, HTTP/YouTube URL validation & embed builder, catalog filtering/sorting, and related movie ranking.

### Admin Module (`/admin/movies`)
- `frontend/src/modules/movies/admin/AdminMoviesPage.jsx`
  - Dark cinema UI aligned with the CineGo design tokens (`#0d0f14` / `#161922` / `#e50914`).
  - Summary counters by movie status, search/status/genre/language filters, shimmer loading skeleton rows, empty-state guidance, formatted durations, and safe deactivation confirmation modal.
  - Uses `AbortController` cleanup to prevent stale responses and race conditions.
- `frontend/src/modules/movies/admin/MovieFormModal.jsx`
  - Reusable create/edit modal with client-side validation and backend error display.
  - Live description character counter (`0 / 2000`), live parsed genre chips, poster image preview with broken-URL warning, and YouTube trailer link detection with quick test link.

### Customer Module (`/movies` & `/movies/:id`)
- `frontend/src/modules/movies/customer/CustomerMoviesPage.jsx`
  - Dark cinema catalog grid with `DISCOVER` header, segmented status tabs (`All Movies`, `Now Showing`, `Coming Soon`), search, genre/language filters, removable active filter chips, sorting (Newest Releases, Title A-Z/Z-A, Duration), shimmer skeleton cards, and clear empty/error states.
  - Syncs active filters and sort selection with URL search parameters (`useSearchParams`) for shareable links and browser back navigation.
  - Direct links to `/movies/:id` and `/showtimes?movieId=<id>`.
- `frontend/src/modules/movies/customer/MovieDetailsPage.jsx`
  - Blurred poster backdrop hero, full synopsis, formatted duration (`2h 18m`) and `Asia/Colombo` release date, poster fallback with initials, shimmer hero loading skeleton, embedded YouTube trailer player, booking CTA, inactive movie notice, and genre-matched **More Movies You Might Like** recommendations.

---

## 5. Automated Testing & Verification

### Backend Tests (27 tests via Mocha)
- **Unit Tests:** `backend/tests/unit/movieValidation.test.js` (8 test cases) - Validates movie payload rules, case-insensitive genre deduplication, partial updates, field bounds, boolean/invalid date & duration rejection, non-string URL rejection, and Mongoose schema constraints.
- **Integration Tests:** `backend/tests/integration/movieApi.test.js` (19 test cases)
  - Public listing with `search`, `genre`, and `status` filters.
  - Detail lookup (`200`, `400` invalid ObjectId, `404` missing record).
  - Admin role protection (`401` unauthenticated, `403` customer role) across `POST`, `PUT`, and `DELETE`.
  - Input validation rejection (`400`) on invalid create/update payloads and invalid IDs.
  - Successful movie creation (`201`), update (`200`), and safe soft-deactivation (`200`, `status: "inactive"`).
  - Edge-case hardening: default inactive exclusion vs `includeInactive=true`, invalid status filter rejection, escaped regex search, repeated query param safety, expired/tampered JWT rejection, empty update rejection, and idempotent deactivation.

### Frontend Unit Tests (27 tests via `node --test`)
- `frontend/src/modules/movies/utils/movieUtils.test.js` (16 tests) - Covers genre parsing, date/duration formatting, form validation, URL & YouTube embed parsing, catalog filtering/sorting, and related movie ranking.
- `frontend/src/modules/movies/services/movieApiClient.test.js` (11 tests) - Covers auth header resolution, query parameter sanitization, URL encoding, `AbortSignal` forwarding, CRUD payloads, response fallbacks, and error propagation.

### Code Quality
- `oxlint`: 0 errors and 0 warnings across `frontend/src/modules/movies/`.
- Vite production build passes cleanly.

### Verification Commands
```bash
# Run Movie backend unit and integration tests
cd backend && npx mocha tests/unit/movieValidation.test.js tests/integration/movieApi.test.js

# Run frontend unit tests (includes 27 Movie module tests)
cd frontend && npm test

# Lint and build frontend
cd frontend && npm run lint && npm run build
```