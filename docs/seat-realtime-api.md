# CineGo Seat Management – Real-Time API

## 1. Overview

The Seat Management module provides real-time seat availability notifications using Socket.IO.

Customers subscribed to the same showtime room receive notifications after successful seat holds, releases and automatic expiry cleanup.

The REST API remains the authoritative source of seat availability.

## 2. Connection Configuration

| Setting | Value |
|---|---|
| Local backend URL | http://localhost:5000 |
| Default frontend origin | http://localhost:5173 |
| Socket.IO transport | websocket |
| Socket.IO version | 4.8.4 |
| Room format | showtime:{showtimeId} |

The frontend origin is configurable through CLIENT_URL.

Example client connection:

```javascript
import { io } from "socket.io-client";

const socket = io("http://localhost:5000", {
    transports: ["websocket"]
});
```

The frontend must install socket.io-client before integration.

## 3. Supported Events

| Event | Direction | Purpose |
|---|---|---|
| showtime:join | Client to server | Subscribe to a showtime |
| showtime:leave | Client to server | Unsubscribe from a showtime |
| seats:updated | Server to client | Notify clients of availability changes |

## 4. Join Showtime Room

Event: showtime:join

Request payload:

```json
{
    "showtimeId": "507f1f77bcf86cd799439011"
}
```

The example ID is illustrative and must be replaced with an existing scheduled showtime ID.

The server validates the showtime before joining its room.

Successful acknowledgement:

```json
{
    "success": true,
    "message": "Showtime room joined successfully",
    "data": {
        "showtimeId": "507f1f77bcf86cd799439011"
    }
}
```

Invalid request acknowledgement:

```json
{
    "success": false,
    "message": "Invalid showtime ID",
    "errors": []
}
```

Showtime IDs must be valid 24-character hexadecimal strings. Uppercase hexadecimal characters are normalized to lowercase.

Missing, cancelled, completed and already started showtimes are rejected.

## 5. Leave Showtime Room

Event: showtime:leave

Request payload:

```json
{
    "showtimeId": "507f1f77bcf86cd799439011"
}
```

Successful acknowledgement:

```json
{
    "success": true,
    "message": "Showtime room left successfully",
    "data": {
        "showtimeId": "507f1f77bcf86cd799439011"
    }
}
```

Leaving a room requires a valid ID format but does not require the showtime to remain available.

Repeated leave requests are safe.

## 6. Seat Availability Update Event

Event: seats:updated

Payload:

```json
{
    "showtimeId": "507f1f77bcf86cd799439011",
    "reason": "hold"
}
```

Supported reasons:

| Reason | Trigger |
|---|---|
| hold | Successful committed seat hold |
| release | Successful release of at least one seat |
| expiry | Successful removal of expired temporary holds |

Notifications are broadcast only to the affected showtime room.

The payload does not expose customer IDs, booking IDs, reservation IDs or authentication credentials.

The notification is an availability invalidation signal, not a complete seat state response.

## 7. Frontend Availability Refresh

After receiving seats:updated, the frontend should refresh:

```text
GET /api/seats/availability/:showtimeId
```

Recommended integration sequence:

1. Connect to the Socket.IO server.
2. Register the seats:updated listener.
3. Join the selected showtime room.
4. Verify the join acknowledgement.
5. Fetch the current seat availability.
6. Refresh availability when a matching notification arrives.
7. Leave the previous room when changing showtimes.
8. Remove listeners when the seat selection component is unmounted.
9. Rejoin the current showtime and refresh availability after reconnecting.

Example notification handler:

```javascript
socket.on("seats:updated", (event) => {
    if (event.showtimeId === selectedShowtimeId) {
        refreshSeatAvailability();
    }
});
```

This example assumes selectedShowtimeId and refreshSeatAvailability are provided by the frontend component.

The frontend should handle overlapping refresh requests and prevent stale responses from replacing newer seat availability.

## 8. Reservation and Notification Consistency

Notifications are emitted after successful database operations.

Failed or rolled-back seat holds do not produce successful hold notifications.

Release requests that remove no reservations do not produce release notifications.

Concurrent attempts to hold the same seat are protected by database transactions and the unique reservation index.

Socket.IO delivery is best effort. A broadcast failure does not roll back a successfully committed reservation.

Clients must refresh availability after reconnecting and should not treat socket notifications as booking confirmations.

## 9. Automatic Expiry Cleanup

Temporary seat holds have a maximum duration of five minutes, limited by the showtime start time.

The scheduler runs immediately after backend startup and subsequently every 60 seconds.

Expired temporary holds are removed using MongoDB transactions.

The cleanup protects:

- Active temporary holds.
- Booked reservations.
- Reservations associated with bookings.
- Reservations with missing or null expiry timestamps.

A single expiry notification is attempted for each affected showtime after successful cleanup.

No expiry notification is sent when no reservations are deleted.

Overlapping scheduler cleanup operations are prevented within the same scheduler instance.

The scheduler recovers from cleanup failures and stops its interval when the HTTP server emits its close event.

## 10. Socket.IO Security and Validation

| Security control | Default limit |
|---|---|
| Showtime rooms per connection | 5 |
| Join and leave requests per window | 30 |
| Rate limit window | 10 seconds |
| Pending operations per connection | 10 |

The server rejects invalid payloads, arrays and unexpected payload fields.

Join and leave operations are processed sequentially per connection.

Invalid requests count towards the request rate limit.

Room membership is removed when a client disconnects.

Rate limiting is connection-specific and does not provide complete distributed denial-of-service or reconnection abuse protection.

Room subscriptions currently do not require JWT authentication because seat availability is public.

Socket subscriptions do not grant permission to create or release reservations.

Protected customer and administrator REST endpoints remain fail-closed until Member 1 authentication is integrated.

## 11. MongoDB Requirements

Seat reservation and expiry cleanup transactions require a MongoDB replica set.

Verified local configuration:

```env
MONGO_URI=mongodb://127.0.0.1:27018/cinego?replicaSet=rs0&directConnection=true
```

The replica set must be initialized and have a writable primary.

The standalone MongoDB instance on port 27017 does not support the required transactions.

The example configuration contains no credentials. Actual environment files must not be committed.

## 12. Testing

From the project root using Windows CMD:

```cmd
set RUN_SEAT_DB_TESTS=1
set RUN_SEAT_HOLD_TESTS=1
set RUN_SEAT_RELEASE_TESTS=1
set RUN_SEAT_EXPIRY_TESTS=1
set RUN_SEAT_CONTROLLER_TESTS=1
set RUN_SEAT_REALTIME_TESTS=1
npm --prefix backend test
```

Final regression result: 209 passing tests, zero failures.

Targeted Socket.IO room tests:

```cmd
npm --prefix backend test -- --grep "Seat Socket.IO Room Integration Tests"
```

Targeted database and real-time integration tests:

```cmd
set RUN_SEAT_REALTIME_TESTS=1
npm --prefix backend test -- --grep "Seat Real-time Database Integration Tests"
```

The integration tests verify actual Socket.IO client connections, MongoDB transactions, room isolation, concurrent reservation protection, rollback behavior and expiry notifications.

Controller integration tests use test-only authentication and do not validate production JWT authentication.

## 13. Runtime Verification

- MongoDB replica set: rs0.
- Writable primary: verified.
- Backend startup: verified.
- Health API: passed.
- Scheduler startup: verified.
- Configured cleanup interval: 60 seconds.
- Observed periodic cleanup detection: 61 seconds.
- Expired hold removal: passed.
- Active and booked reservation protection: passed.
- Temporary test database removal: passed.

The periodic cleanup test used an isolated Node.js process and temporary database without mock timers.

Periodic deletion within the actual running application server process remains to be verified.

See seat-runtime-verification.md for detailed evidence.

## 14. Remaining Integration Tasks

### Member 1 – Authentication

- [ ] Verify authentication middleware in develop.
- [ ] Integrate real JWT authentication.
- [ ] Replace temporary HTTP 503 route protection.
- [ ] Verify customer and administrator authorization.
- [ ] Test real authenticated reservation ownership.

### Member 3 and Member 4 – Halls and Showtimes

- [ ] Verify shared hall and showtime model compatibility.
- [ ] Test availability against actual shared module records.

### Member 6 – Booking

- [ ] Coordinate reservation conversion from held to booked.
- [ ] Verify reservation ownership and expiry during confirmation.
- [ ] Coordinate booking and payment transactions.
- [ ] Coordinate cancellation and seat availability notifications.
- [ ] Agree on additional booking event contracts.

### Frontend and Final Verification

- [ ] Implement customer seat selection.
- [ ] Implement administrator seat management.
- [ ] Integrate Socket.IO client subscriptions.
- [ ] Implement reconnect and availability refresh handling.
- [ ] Verify required indexes in the application database.
- [ ] Verify application-level periodic cleanup and shutdown.
- [ ] Review dependency audit findings.
- [ ] Complete full application end-to-end testing.

## 15. Day 07 Implementation History

| Commit | Description |
|---|---|
| e922533 | Socket.IO showtime room management |
| 4ef1e6c | Real-time hold updates |
| a64fb99 | Real-time release updates |
| 8482abd | Real-time expiry updates |
| 7e11434 | Socket.IO security limits |
| e6541aa | Database and Socket.IO integration tests |
| 4731513 | Runtime verification evidence |

## 16. Milestone Summary

The real-time Seat Management backend milestone implements and validates showtime room subscriptions, hold notifications, release notifications, automatic expiry notifications and connection-level security controls.

All 209 automated regression tests passed.

Production authentication, shared booking integration, frontend integration and full system end-to-end testing remain pending.

Completion of this milestone does not represent completion of the entire Seat Management module.