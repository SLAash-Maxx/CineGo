# Seat Management — Frontend Implementation

## 1. Implementation Overview

- Project: CineGo Cinema Booking System
- Module: Seat Management
- Owner: Member 5
- Branch: `feature/seats`
- Milestone: Day 08
- Verification date: 2026-12-20
- Tested implementation checkpoint: `3445d26`

The Day 08 milestone establishes the frontend service and business logic required for the customer seat selection interface.

## 2. Implemented Components

| Component | File |
|---|---|
| Seat API service | `frontend/src/modules/seats/services/seatApi.js` |
| Seat selection logic | `frontend/src/modules/seats/utils/seatSelection.js` |
| Seat pricing logic | `frontend/src/modules/seats/utils/seatPricing.js` |
| Real-time subscription service | `frontend/src/modules/seats/services/seatSocket.js` |

## 3. Seat API Integration

The frontend uses the existing shared Axios service.

Supported endpoints:

- GET `/api/seats/availability/:showtimeId`
- POST `/api/seats/hold`
- POST `/api/seats/release`

The availability service supports request cancellation and preserves backend response metadata.

Hold and release request functions are implemented. Production authentication integration remains pending.

## 4. Seat Selection Logic

The selection utilities support:

- MongoDB ObjectId validation.
- Selecting and deselecting available seats.
- Multiple-seat selection.
- Prevention of duplicate selections.
- Rejection of booked, held, inactive and unavailable seats.
- Reconciliation with updated seat availability.
- Selected seat label generation.
- Validation before submitting seat selections.

Local seat selection does not represent a confirmed database reservation.

## 5. Ticket Pricing

The frontend calculates the estimated ticket total using:

`Total = Showtime ticket price × Selected seat count`

Pricing supports decimal values, input validation and LKR currency formatting.

The implementation is aligned with the inspected Member 6 frontend pricing logic. No additional booking fee or seat-type surcharge has been introduced.

Final pricing must be validated by the integrated booking backend.

## 6. Real-Time Seat Availability

The real-time service uses the shared Socket.IO client.

Implemented events:

- `showtime:join`
- `showtime:leave`
- `seats:updated`

Supported functionality:

- Showtime room subscription.
- Join acknowledgement validation.
- Availability refresh after hold, release and expiry events.
- Filtering unrelated showtime events.
- Automatic room rejoining after reconnection.
- Request cancellation and stale response protection.
- Subscription cleanup.
- Shared socket connection preservation.
- Connection and subscription error reporting.

Socket.IO events are treated as availability invalidation notifications. The REST API remains the authoritative source of seat availability.

Room cleanup is best effort. Multiple independent subscriptions to the same room require further coordination.

## 7. Automated Testing

| Test category | Passed |
|---|---:|
| Backend regression | 209 |
| Frontend API service | 9 |
| Frontend seat selection | 28 |
| Frontend pricing | 19 |
| Frontend Socket.IO service | 30 |
| Total | 295 |

Final regression results:

- Backend: 209 passing in approximately 9 seconds.
- Frontend: 86 passing.
- Failed tests: 0.
- Frontend skipped tests: 0.
- Lint warnings: 0.
- Lint errors: 0.
- Production build: successful.
- Production build duration: 806 ms.
- MongoDB replica set: `rs0`.
- Writable primary: verified.

Backend tests include database and Socket.IO integration testing.

Frontend API and Socket.IO tests use mocked dependencies. Actual browser-to-backend integration remains pending.

## 8. Test Environment Fix

Parallel frontend tests previously produced a Vite WebSocket port conflict on port 24678.

The test server configuration was updated with:

```javascript
server: {
    middlewareMode: true,
    watch: null,
    hmr: false,
    ws: false
}
```

This configuration applies only to the relevant test files.

The subsequent frontend regression runs completed successfully without the reported port conflict.

## 9. Git Milestones

| Commit | Description |
|---|---|
| `1ab03d6` | Frontend baseline verification |
| `46597b2` | Seat API service and automated tests |
| `bdd23e7` | Seat selection and validation logic |
| `f60efdf` | Ticket pricing and currency formatting |
| `3445d26` | Real-time seat subscriptions and automated tests |

All five implementation milestones have been pushed to `origin/feature/seats`.

## 10. Cross-Module Integration Checklist

### Member 1 — Authentication

- [ ] Inspect the latest authentication implementation.
- [ ] Verify JWT identity and role contracts.
- [ ] Replace temporary fail-closed authentication middleware.
- [ ] Test protected routes using actual authentication.

### Member 3 — Cinema and Hall Management

- [ ] Verify hall schema and active status.
- [ ] Verify seat-to-hall relationships.
- [ ] Verify hall capacity consistency.
- [ ] Test integrated hall and seat management.

### Member 4 — Showtime Management

- [ ] Verify actual showtime API responses.
- [ ] Verify showtime ID, hall ID, ticket price and status fields.
- [ ] Verify navigation to `/seats?showtimeId=...`.
- [ ] Test cancelled and started showtime restrictions.

### Member 6 — Booking Management

- [ ] Verify checkout request and response contracts.
- [ ] Verify selected seat identifiers.
- [ ] Verify authoritative backend pricing.
- [ ] Verify reservation ownership.
- [ ] Verify conversion from held to booked status.
- [ ] Test booking cancellation and seat release.
- [ ] Test concurrent booking requests.

## 11. Remaining Frontend Tasks

- [ ] Implement the customer seat selection interface using the agreed Figma design.
- [ ] Implement the admin seat management interface.
- [ ] Connect the frontend services to actual UI components.
- [ ] Implement loading, empty and error states.
- [ ] Display available, selected, held, booked and unavailable seats.
- [ ] Verify actual browser Socket.IO communication.
- [ ] Integrate authentication and booking workflows.
- [ ] Coordinate shared Socket.IO room ownership.
- [ ] Review and resolve outstanding dependency security findings.

## 12. Team Integration Strategy

Development remains isolated on the `feature/seats` branch until the required team dependencies are ready.

Before merging:

1. Fetch the latest remote branches.
2. Inspect updated API contracts and database schemas.
3. Review authentication and booking dependencies.
4. Integrate approved changes from `develop`.
5. Resolve Git conflicts without overwriting unrelated member implementations.
6. Resolve cross-module field and endpoint mismatches.
7. Run backend and frontend regression tests.
8. Run cross-module integration tests.
9. Perform end-to-end customer and admin workflow testing.
10. Submit a reviewed pull request to `develop`.

Passing isolated module tests does not guarantee that the complete integrated system is defect-free.

## 13. Milestone Conclusion

The Day 08 frontend service and business logic implementation has passed its planned regression verification.

The customer and admin interfaces, production authentication, booking integration and complete system testing remain pending.

The implemented services and automated tests provide the foundation for subsequent UI development and cross-module integration.