# CineGo Database Schema

## Database Configuration

- Database: MongoDB
- Database Name: cinego
- ODM: Mongoose
- Primary Key: MongoDB ObjectId

## 1. Users Collection

Owner: Member 1

Fields:
- _id: ObjectId
- name: String
- email: String (Unique)
- passwordHash: String
- phone: String
- role: customer | admin
- status: active | inactive
- createdAt: Date
- updatedAt: Date

## 2. Movies Collection

Owner: Member 2

Fields:
- _id: ObjectId
- title: String
- description: String
- genre: Array of Strings
- duration: Number (Minutes)
- language: String
- releaseDate: Date
- posterUrl: String
- trailerUrl: String
- status: coming_soon | now_showing | inactive
- createdAt: Date
- updatedAt: Date

## 3. Cinemas Collection

Owner: Member 3

Fields:
- _id: ObjectId
- name: String
- location: String
- address: String
- contactNumber: String
- status: active | inactive
- createdAt: Date
- updatedAt: Date

## 4. Halls Collection

Owner: Member 3

Fields:
- _id: ObjectId
- cinemaId: ObjectId (Cinemas)
- name: String
- screenType: String
- status: active | inactive
- createdAt: Date
- updatedAt: Date

## 5. Showtimes Collection

Owner: Member 4

Fields:
- _id: ObjectId
- movieId: ObjectId (Movies)
- hallId: ObjectId (Halls)
- startTime: Date
- endTime: Date
- ticketPrice: Number (LKR)
- status: scheduled | cancelled | completed
- createdAt: Date
- updatedAt: Date

## 6. Seats Collection

Owner: Member 5

Fields:
- _id: ObjectId
- hallId: ObjectId (Halls)
- row: String
- seatNumber: Number
- seatType: standard | premium
- status: active | unavailable
- createdAt: Date
- updatedAt: Date

Unique Index:
- hallId + row + seatNumber

## 7. Bookings Collection

Owner: Member 6

Fields:
- _id: ObjectId
- bookingReference: String (Unique)
- userId: ObjectId (Users)
- showtimeId: ObjectId (Showtimes)
- seatIds: Array of ObjectIds (Seats)
- totalAmount: Number (LKR)
- paymentStatus: pending | paid | failed | refunded
- bookingStatus: pending | confirmed | cancelled
- checkInStatus: not_checked_in | checked_in (Default: not_checked_in)
- checkedInAt: Date (Optional, default: null)
- checkedInBy: ObjectId (Users, optional, default: null)
- expiresAt: Date (Optional, default: null)
- deletedAt: Date (Optional, default: null)
- createdAt: Date
- updatedAt: Date

## 8. Seat Reservations Collection

Owners: Members 5 and 6 (Integration)

Fields:
- _id: ObjectId
- showtimeId: ObjectId (Showtimes)
- seatId: ObjectId (Seats)
- bookingId: ObjectId (Bookings, optional)
- userId: ObjectId (Users)
- status: held | booked
- expiresAt: Date (Optional)
- createdAt: Date
- updatedAt: Date

Unique Index:
- showtimeId + seatId

## Common Database Rules

1. Use ObjectId for collection references.
2. Enable Mongoose timestamps.
3. Validate all required fields.
4. Store passwords as secure hashes.
5. Store dates in UTC.
6. Display dates in Sri Lanka local time.
7. Use LKR for all ticket prices.
8. Prevent overlapping hall showtimes.
9. Prevent duplicate seat reservations.
10. Calculate booking prices on the server.
11. Preserve historical booking records.
12. Validate all referenced records.
13. Coordinate schema changes with all members.
14. Use atomic operations and transactions
    where required for booking consistency.
15. Never expose password hashes through APIs.