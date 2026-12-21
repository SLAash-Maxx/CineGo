const mongoose = require("mongoose");

const SeatReservation = require("../models/SeatReservation");

const {
    validateSeatHoldInput
} = require("../utils/seatHoldValidation");

class SeatReleaseError extends Error {
    constructor(message, statusCode) {
        super(message);
        this.name = "SeatReleaseError";
        this.statusCode = statusCode;
    }
}

async function releaseSeats(userId, data) {

    // Validate authenticated user
    if (!mongoose.isObjectIdOrHexString(userId)) {
        throw new SeatReleaseError(
            "Authentication required",
            401
        );
    }

    // Validate showtime ID and seat IDs
    const validation = validateSeatHoldInput(data);

    if (!validation.success) {
        throw new SeatReleaseError(
            validation.message,
            validation.statusCode
        );
    }

    const { showtimeId, seatIds } = validation.data;

    await SeatReservation.init();

    const session = await mongoose.startSession();

    try {

        return await session.withTransaction(async () => {

            // Release only the current user's temporary holds
            const result = await SeatReservation.deleteMany(
                {
                    showtimeId,
                    seatId: { $in: seatIds },
                    userId,
                    status: "held",
                    bookingId: null
                },
                { session }
            );

            const releasedCount = result.deletedCount;

            return {
                success: true,
                message: "Seat release request processed successfully",
                data: {
                    showtimeId,
                    requestedSeats: seatIds.length,
                    releasedSeats: releasedCount,
                    notReleasedSeats:
                        seatIds.length - releasedCount
                }
            };

        });

    } finally {

        await session.endSession();

    }
}

module.exports = {
    releaseSeats,
    SeatReleaseError
};