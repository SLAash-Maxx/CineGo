# Member 3: Cinema & Hall Management — Quality, Static Analysis & Test Evidence

- **Module:** Cinema & Hall Management (Member 3)
- **Branch:** `feature/cinemas`
- **Verification Date:** 2 January 2027
- **Purpose:** Verified static code analysis metrics, automated test counts, and design practices for PUSL3120 Group Report (D1).

---

## 1. Static Code Analysis Metrics

### 1.1 Backend — ESLint 10
Command executed against all 8 Member 3 backend source files (`models/Cinema.js`, `models/Hall.js`, `controllers/cinemaController.js`, `controllers/hallController.js`, `routes/cinemaRoutes.js`, `routes/hallRoutes.js`, `services/hallCapacityService.js`, `seeds/cinemasSeed.js`):

```powershell
.\node_modules\.bin\eslint.cmd --no-config-lookup --rule "no-unused-vars: warn" --rule "eqeqeq: warn" --rule "no-var: error" --rule "prefer-const: warn" models/Cinema.js models/Hall.js controllers/cinemaController.js controllers/hallController.js routes/cinemaRoutes.js routes/hallRoutes.js services/hallCapacityService.js seeds/cinemasSeed.js
```

| Metric | Before Fix | After Fix | Resolution |
|---|---|---|---|
| Errors | 0 | **0** | Clean |
| Warnings (`no-unused-vars`) | 7 | **0** | Converted unused `catch (error)` bindings in `cinemaController.js` (3) and `hallController.js` (4) to optional `catch` bindings |
| `eqeqeq` / `no-var` / `prefer-const` | 0 | **0** | Strict equality and `const`/`let` used throughout |

### 1.2 Frontend — Oxlint (`npm run lint`)
Command executed against all 11 Member 3 frontend source and test files (`src/modules/cinemas/**`, `tests/unit/cinemaHelpers.test.js`, `tests/unit/cinemaService.test.js`):

```powershell
.\node_modules\.bin\oxlint.cmd src/modules/cinemas tests/unit/cinemaHelpers.test.js tests/unit/cinemaService.test.js
```

| Metric | Result |
|---|---|
| Files Checked | 11 |
| Rules Applied | 104 (including React 19 hooks & `set-state-in-effect`) |
| Errors | **0** |
| Warnings | **0** |

---

## 2. Automated Test Suite Evidence (97 Member 3 Tests Passing)

### 2.1 Backend Automated Tests (Mocha + Chai + Supertest) — 79 Passing
| Test File | Type | Passing | Coverage Focus |
|---|---|---|---|
| `backend/tests/unit/cinema.model.test.js` | Unit | 10 | Required fields, trimming, min/max boundary values, Sri Lankan/international phone validation, timestamps, status enum |
| `backend/tests/unit/hall.model.test.js` | Unit | 11 | `Cinema` ObjectId ref, compound unique index `{ cinemaId, name }`, absence of manual `capacity`, min/max boundary values, trimming, status enum |
| `backend/tests/unit/cinema.api.test.js` | Unit / API | 20 | `GET/POST/PUT/DELETE /api/cinemas`, query filters, field allowlisting, safe deactivation, safe `500` handling |
| `backend/tests/unit/hall.api.test.js` | Unit / API | 20 | `GET/POST/PUT/DELETE /api/halls` & `/cinema/:cinemaId`, route ordering, parent cinema checks, `409` duplicate conflicts |
| `backend/tests/unit/cinemas.seed.test.js` | Contract | 4 | Deterministic ObjectIds, schema validation for all seed records, active parent references, unique hall names |
| `backend/tests/unit/hallCapacity.service.test.js` | Unit / API | 4 | Active-seat `$match`/`$group` aggregation, ID deduplication, derived `capacity` on all 3 Hall `GET` endpoints |
| `backend/tests/integration/cinemaHall.integration.test.js` | Integration | 9 | End-to-end Cinema ↔ Hall reference integrity, screen types, branch-scoped uniqueness, safe deactivation preservation, `401`/`403` admin JWT authorization |
| `backend/tests/integration/cinemaHall.smoke.test.js` | Smoke | 1 | Full `health -> auth -> cinema -> hall -> derived capacity -> update -> safe deactivation` lifecycle |
| **Backend Subtotal** | | **79** | **0 failing** |

### 2.2 Frontend Automated Tests (`node --test`) — 18 Passing
| Test File | Type | Passing | Coverage Focus |
|---|---|---|---|
| `frontend/tests/unit/cinemaHelpers.test.js` | Unit | 12 | `validateCinemaForm`, `validateHallForm` (including boundary-value analysis), `buildShowtimesUrl`, `filterCustomerCinemas` |
| `frontend/tests/unit/cinemaService.test.js` | Unit | 6 | `buildParams`, `extractApiError`, `getAuthConfig`, and all 10 `createCinemaApiClient` CRUD calls with Bearer auth |
| **Frontend Subtotal** | | **18** | **0 failing** |

### 2.3 Production Build Verification
- `frontend`: `npm run build` (`vite build`) — **Succeeded** (`0` errors).

---

## 3. Applied Software Design Practices (for Report D1)

- **MVC + Service Layer (Backend):** Models (`Cinema.js`, `Hall.js`), Controllers (`cinemaController.js`, `hallController.js`), Routes (`cinemaRoutes.js`, `hallRoutes.js`), and cross-module Capacity Service (`hallCapacityService.js`) separate persistence, business logic, and HTTP routing cleanly.
- **DRY (Don't Repeat Yourself):** Shared `ConfirmDeactivateModal.jsx` reused for both Cinema and Hall safe deactivation; shared `cinemaHelpers.js` validators reused by both `CinemaFormModal.jsx` and `HallFormModal.jsx`.
- **SOLID — Dependency Inversion:** `createCinemaApiClient(httpClient, storage)` injects HTTP and storage dependencies so `cinemaService.js` works with Axios in production and pure mocks in automated unit tests.
- **Security & Data Integrity:** Server-side `requireAuth` + `requireRole("admin")` JWT middleware on all write routes, explicit field allowlisting (`pickAllowedFields`), regex escaping for search queries, safe deactivation (`status: "inactive"`) preserving historical showtimes/seats/bookings, and seat-derived hall capacity.

---

## 4. Docker Config, Smoke Test & Accessibility Verification (31 Dec 2026)

- **Docker Compose Validation:** `docker compose config --quiet` exited with code `0` (valid multi-container Compose configuration for `mongodb`, `backend`, and `frontend`).
- **End-to-End API Smoke Pass:** `backend/tests/integration/cinemaHall.smoke.test.js` verified `/api/health`, unauthenticated write rejection (`401`), Admin Cinema & Hall creation, public active lookup, dynamic active-seat capacity aggregation, hall updates, and safe deactivation preserving historical records.
- **Responsive & Keyboard Accessibility Audit:**
  - Added high-contrast `:focus-visible` keyboard focus rings (`2px solid var(--text)`) to `<select>` controls and Customer Showtimes links across all Member 3 stylesheets.
  - Added `@media (max-width: 640px)` responsive layouts for admin headers, filter/row action buttons, form modals, and customer cinema/hall cards to prevent overflow on narrow mobile screens.
  - Verified `vite build` (0 errors) and `oxlint` (0 warnings, 0 errors across 11 Member 3 files).
