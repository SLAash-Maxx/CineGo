# Seat Management Admin UI — Baseline Review

## 1. Project Information

- Project: CineGo Cinema Booking System
- Module: Seat Management
- Responsibility: Member 5
- Milestone: Day 10 — Admin Seat Management UI
- Branch: feature/seats
- Baseline commit: 610b56e
- Integration reference: Pull Request #26

## 2. Design Reference

The original Figma Make source is maintained outside the Git repository at `D:\CineGo\Figma-Reference`.

Reviewed components:

- SeatManagement
- SeatLayoutDialog
- SeatRecordDialog
- SeatPreviewDialog
- Related seat management CSS styles

The implementation will follow the original visual seat layout editor rather than a table-based interface.

## 3. Existing Implementation

The project already includes:

- Seat and SeatReservation database models.
- Seat CRUD and hall-based seat listing.
- Showtime-specific seat availability.
- Atomic seat hold and release operations.
- Reservation expiry and Socket.IO updates.
- Frontend seat API, selection, pricing and socket utilities.
- Shared admin layout and navigation.
- Existing cinema and hall API services.

## 4. Backend Compatibility

| Property | Backend representation |
|---|---|
| Seat identifier | MongoDB ObjectId |
| Hall reference | hallId |
| Row | row |
| Seat number | seatNumber |
| Seat type | standard, premium |
| Seat status | active, unavailable |

Seat creation requires a valid active hall, a non-empty row and a positive integer seat number.

Seat updates support seatType and status only.

Seat deletion must respect existing reservations and booking history.

## 5. UI Implementation Scope

- Cinema and hall selectors.
- Physical seat capacity summary.
- Visual seat layout editor.
- Standard, premium and unavailable seat states.
- Individual seat creation.
- Seat details and editing dialogs.
- Seat deletion confirmation.
- Layout generation draft and preview.
- Loading, empty, error and success states.
- Responsive module styling.

Existing cinema and hall services will be reused.

## 6. Figma Adaptations

The Figma prototype uses local seat identifiers, mock data, accessible seat categories and draft layout persistence.

The production implementation will use actual backend records and MongoDB identifiers.

Accessible seat categories are not currently supported by the backend.

Row and seat number will remain read-only during seat editing.

Bulk layout persistence requires a separate API design decision. The UI must not report a generated draft as successfully persisted.

## 7. Integration Limitations

Admin seat write endpoints and individual seat details remain protected by temporary authentication middleware returning HTTP 503.

Authentication protection must not be bypassed.

Authenticated CRUD verification remains pending until Member 1 integration.

Booking integration and full end-to-end testing remain pending.

Post-merge deployment workflow results have not yet been verified.

## 8. Baseline Verification

Previously recorded integration results:

- Backend regression: 442 passing tests.
- Frontend regression: 86 passing tests.
- Runtime API checks: 7 successful checks.
- Pre-merge GitHub CI: 6 successful checks.
- Frontend production build: successful.
- Local and remote feature/seats synchronized with origin/develop at commit 610b56e.

These results describe the integration baseline, not the completed Admin UI.

## 9. Implementation Milestones

1. Baseline documentation.
2. Admin page structure and routing.
3. Cinema, hall and seat data integration.
4. Visual seat layout editor.
5. Seat record dialogs.
6. Layout generation and preview.
7. Admin CRUD API integration and testing.
8. Final regression and documentation.

Each milestone will be reviewed, tested where applicable, committed and pushed separately to feature/seats.