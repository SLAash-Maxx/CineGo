const mongoose = require("mongoose");

const seatReservationSchema = new mongoose.Schema(
    {
        showtimeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Showtime",
            required: true
        },
        seatId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Seat",
            required: true
        },
        bookingId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking"
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        status: {
            type: String,
            required: true,
            enum: ["held", "booked"],
            default: "held"
        },
        expiresAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

seatReservationSchema.index(
    { showtimeId: 1, seatId: 1 },
    { unique: true }
);

module.exports = mongoose.model(
    "SeatReservation",
    seatReservationSchema
);