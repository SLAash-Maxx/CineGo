# Member 2: Movie Management — Quality, Static Analysis & Test Evidence

- **Module:** Movie Management (Member 2)
- **Branch:** `feature/movies`
- **Verification Date:** 2 January 2027
- **Purpose:** Verified static code analysis metrics, automated test counts, and applied design practices for PUSL3120 Group Report (D1).

---

## 1. Static Code Analysis Metrics

### 1.1 Backend — ESLint
Command executed against all 5 Member 2 backend JavaScript source files (`models/Movie.js`, `controllers/movieController.js`, `routes/movieRoutes.js`, `middleware/movieAuthMiddleware.js`, `seeds/moviesSeed.js`):

```powershell
.\node_modules\.bin\eslint.cmd --no-config-lookup --rule "no-unused-vars: warn" --rule "eqeqeq: warn" --rule "no-var: error" --rule "prefer-const: warn" models/Movie.js controllers/movieController.js routes/movieRoutes.js middleware/movieAuthMiddleware.js seeds/moviesSeed.js
```

| Metric | Before Fix | After Fix | Resolution |
|---|---|---|---|
| Errors | 0 | **0** | Clean |
| Warnings (`no-unused-vars`) | 3 | **0** | Converted unused `catch (error)` bindings in `movieController.js` (lines 203, 239, 402) to optional `catch` bindings |
| `eqeqeq` / `no-var` / `prefer-const` | 0 | **0** | Strict equality and `const`/`let` used throughout |

### 1.2 Frontend — Oxlint (`npm run lint`)
Command executed against all 10 Member 2 frontend source and test files (`src/modules/movies/**`):

```powershell
.\node_modules\.bin\oxlint.cmd src/modules/movies
```

| Metric | Result |
|---|---|
| Files Checked | 10 |
| Rules Applied | 104 (including React hooks rules) |
| Errors | **0** |
| Warnings | **0** |

---

## 2. Automated Test Suite Evidence (73 Member 2 Tests Passing)

### 2.1 Backend Automated Tests (Mocha + Chai + Supertest) — 32 Passing
| Test File | Type | Passing | Coverage Focus |
|---|---|---|---|
| `backend/tests/unit/movieValidation.test.js` | Unit | 8 | Required fields, duration bounds, genre normalization, URL validation, status enum checks |
| `backend/tests/unit/movies.seed.test.js` | Contract / Unit | 5 | Deterministic ObjectId uniqueness, Mongoose schema compliance for all 7 seed records, HTTPS TMDB poster URLs, `now_showing` & `coming_soon` coverage, idempotent upsert behavior |
| `backend/tests/integration/movieApi.test.js` | Integration / API | 19 | `GET/POST/PUT/DELETE /api/movies`, search/genre/status filters, admin JWT authorization (`401`/`403`), safe deactivation, error responses |
| **Backend Subtotal** | | **32** | **0 failing** (Full backend suite: 550 passing, 0 failing) |

### 2.2 Frontend Automated Tests (`node --test`) — 41 Passing
| Test File | Type | Passing | Coverage Focus |
|---|---|---|---|
| `frontend/src/modules/movies/utils/movieUtils.test.js` | Unit | 23 | Form parsing & boundary validation, URL/YouTube embed extraction, duration/date formatting, catalog filtering/sorting, related-movie ranking, malformed input handling |
| `frontend/src/modules/movies/services/movieApiClient.test.js` | Unit | 18 | Auth header token priority & storage fallbacks, query param building, ID URL encoding, AbortSignal forwarding, CRUD calls, error propagation |
| **Frontend Subtotal** | | **41** | **0 failing** |

### 2.3 Production Build Verification
- `frontend`: `npm run build` (`vite build`) — **Succeeded** (`0` errors).

---

## 3. Applied Software Design Practices (for Report D1)

- **MVC + Middleware Layer (Backend):** `Movie.js` (model), `movieController.js` (business logic & validation), `movieRoutes.js` (routing), and `movieAuthMiddleware.js` (authentication/role enforcement) maintain clean separation of concerns.
- **DRY & Reusable UI Components (Frontend):** Extracted `MoviePoster.jsx` to centralize poster rendering, broken-image error state, and initials fallback across `CustomerMoviesPage.jsx` and `MovieDetailsPage.jsx`; shared `movieUtils.js` handles validation, formatting, filtering, and sorting.
- **SOLID — Dependency Inversion:** `createMovieService(httpClient, { storage })` injects HTTP and storage dependencies so `movieService.js` operates with Axios in production and isolated mocks in `node --test` unit tests.
- **Idempotent Data Seeding:** `backend/seeds/moviesSeed.js` upserts 7 curated movies (`backend/seeds/movieSamples.json`) with deterministic ObjectIds (`675f10000000000000000101`–`675f10000000000000000107`) and verified TMDB `w500` posters using `upsert: true` and `runValidators: true`, preventing duplicates on repeated runs.
- **Security & Data Integrity:** Admin JWT checks (`requireAuth`, `requireRole("admin")`) guard all write endpoints, strict `http://`/`https://` URL validation prevents unsafe `posterUrl`/`trailerUrl` protocols, and safe deactivation preserves historical showtime and booking references.
