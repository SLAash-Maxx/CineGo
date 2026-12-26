# Movie Management Module (Member 2)

This document describes the architecture, API contracts, frontend routes, and verification coverage for the CineGo Movie Management module (`feature/movies`).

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
| `GET` | `/api/movies` | Public | Lists movies with optional `status`, `genre`, and `search` query filters. |
| `GET` | `/api/movies/:id` | Public | Returns full movie details by MongoDB ObjectId (`400` on invalid ID, `404` if not found). |
| `POST` | `/api/movies` | Admin (`Bearer` JWT) | Validates payload and creates a new movie (`201`). |
| `PUT` | `/api/movies/:id` | Admin (`Bearer` JWT) | Validates ObjectId and payload, then updates movie fields (`200`). |
| `DELETE` | `/api/movies/:id` | Admin (`Bearer` JWT) | Soft-deactivates the movie by setting `status: "inactive"` (`200`). |

### Authorization Rules
- Missing or invalid JWT returns `401 Unauthorized`.
- Authenticated non-admin users (e.g., `customer`) receive `403 Forbidden` on `POST`, `PUT`, and `DELETE`.

---

## 4. Frontend Implementation

### Service Layer
- `frontend/src/modules/movies/services/movieService.js` — Axios client helpers for public listing, detail lookup, admin creation, update, and soft-deactivation.

### Admin Module (`/admin/movies`)
- `frontend/src/modules/movies/admin/AdminMoviesPage.jsx`
  - Summary counters by movie status, search/status/genre filters, movie management table, and safe deactivation confirmation flow.
- `frontend/src/modules/movies/admin/MovieFormModal.jsx`
  - Reusable create/edit modal with client-side validation and backend error display.
  - Live description character counter (`0 / 2000`), live parsed genre chips, poster image preview with broken-URL warning, and YouTube trailer link detection with quick test link.

### Customer Module (`/movies` & `/movies/:id`)
- `frontend/src/modules/movies/customer/CustomerMoviesPage.jsx`
  - Status tabs (`All Movies`, `Now Showing`, `Coming Soon`), search, genre filter, language filter, removable active filter chips, and sorting (Newest Releases, Title A–Z/Z–A, Duration).
  - Syncs active filters and sort selection with URL search parameters (`useSearchParams`) for shareable links and browser back navigation.
  - Direct links to `/movies/:id` and `/showtimes?movieId=<id>`.
- `frontend/src/modules/movies/customer/MovieDetailsPage.jsx`
  - Full movie synopsis, release date formatted for `Asia/Colombo`, poster fallback with initials, embedded YouTube trailer player, booking CTA, inactive movie notice, and genre-matched **More Movies You Might Like** recommendations.

---

## 5. Automated Testing & Verification

- **Integration Tests:** `backend/tests/integration/movieApi.test.js` (14 test cases)
  - Public listing with `search`, `genre`, and `status` filters.
  - Detail lookup (`200`, `400` invalid ObjectId, `404` missing record).
  - Admin role protection (`401` unauthenticated, `403` customer role) across `POST`, `PUT`, and `DELETE`.
  - Input validation rejection (`400`) on invalid create/update payloads and invalid IDs.
  - Successful movie creation (`201`), update (`200`), and safe soft-deactivation (`200`, `status: "inactive"`).

### Verification Commands
```bash
# Run Movie API integration tests
cd backend && npx mocha --recursive tests --grep "Movie API Tests"

# Verify frontend production build
cd frontend && npm run build