const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const SeatReservation = require("../models/SeatReservation");

async function expirePendingBookings(
    now = new Date(),
    { onExpired = () => {} } = {}
) {

    if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
        throw new TypeError("Invalid expiry reference time");
    }

    const expiryFilter = {
        bookingStatus: "pending",
        paymentStatus: "pending",
        deletedAt: null,
        expiresAt: {
            $type: "date",
            $lte: now
        }
    };

    const candidates = await Booking.find(expiryFilter)
        .select("_id")
        .lean();

    let expiredCount = 0;
    const affectedShowtimes = new Set();

    for (const candidate of candidates) {

        const session = await mongoose.startSession();

        try {

            const result = await session.withTransaction(async () => {

                const booking = await Booking.findOne({
                    _id: candidate._id,
                    ...expiryFilter
                }).session(session);

                if (!booking) {
                    return null;
                }

                booking.bookingStatus = "cancelled";
                booking.expiresAt = null;

                await booking.save({ session });

                await SeatReservation.deleteMany({
                    bookingId: booking._id,
                    showtimeId: booking.showtimeId,
                    userId: booking.userId,
                    seatId: { $in: booking.seatIds },
                    status: "held"
                }, { session });

                return {
                    showtimeId: String(booking.showtimeId)
                };
            });

            if (result) {
                expiredCount++;
                affectedShowtimes.add(result.showtimeId);

                try {
                    await onExpired(result.showtimeId);
                } catch (error) {
                    console.error(
                        "Booking expiry notification failed:",
                        error.message
                    );
                }
            }

        } finally {
            await session.endSession();
        }
    }

    return {
        expiredCount,
        affectedShowtimes: [...affectedShowtimes]
    };
}

module.exports = {
    expirePendingBookings
};