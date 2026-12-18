
const mongoose = require("mongoose");
const SeatReservation = require("../models/SeatReservation");

class SeatExpiryError extends Error {
    constructor(message, statusCode) {
        super(message);
        this.name = "SeatExpiryError";
        this.statusCode = statusCode;
    }
}

async function cleanupExpiredHolds(now = new Date()) {

    if (
        !(now instanceof Date) ||
        Number.isNaN(now.getTime())
    ) {
        throw new SeatExpiryError(
            "Invalid cleanup reference time",
            400
        );
    }

    const cutoff = new Date(now.getTime());

    await SeatReservation.init();

    const filter = {
        status: "held",
        bookingId: null,
        expiresAt: {
            $type: "date",
            $lte: cutoff
        }
    };

    const session = await mongoose.startSession();

    try {

        return await session.withTransaction(async () => {

            const showtimeIds = await SeatReservation
                .distinct("showtimeId", filter)
                .session(session);

            const result = await SeatReservation.deleteMany(
                filter,
                { session }
            );

            return {
                success: true,
                message: "Expired seat holds cleaned successfully",
                data: {
                    deletedCount: result.deletedCount,
                    cutoffTime: cutoff,
                    affectedShowtimeIds:
                        result.deletedCount > 0
                            ? showtimeIds.map(String).sort()
                            : []
                }
            };

        });

    } finally {

        await session.endSession();

    }
}

module.exports = {
    cleanupExpiredHolds,
    SeatExpiryError
};
