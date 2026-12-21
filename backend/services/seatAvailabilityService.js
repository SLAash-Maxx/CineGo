const Seat = require("../models/Seat");
const SeatReservation = require("../models/SeatReservation");

async function getSeatAvailability(showtimeId, hallId) {

    const now = new Date();

    const seats = await Seat.find({ hallId })
        .select("_id row seatNumber seatType status")
        .sort({ row: 1, seatNumber: 1 })
        .lean();

    const reservations = await SeatReservation.find({
        showtimeId,
        seatId: {
            $in: seats.map((seat) => seat._id)
        },
        $or: [
            {
                status: "booked"
            },
            {
                status: "held",
                $or: [
                    {
                        expiresAt: { $gt: now }
                    },
                    {
                        bookingId: { $ne: null }
                    },
                    {
                        expiresAt: {
                            $not: { $type: "date" }
                        }
                    }
                ]
            }
        ]
    })
        .select("seatId status")
        .lean();

    const reservationBySeat = new Map(
        reservations.map((reservation) => [
            String(reservation.seatId),
            reservation.status
        ])
    );

    return seats.map((seat) => ({
        ...seat,
        availability: reservationBySeat.get(String(seat._id))
            ?? (
                seat.status === "active"
                    ? "available"
                    : "unavailable"
            )
    }));
}

module.exports = { getSeatAvailability };