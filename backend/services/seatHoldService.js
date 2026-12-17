const mongoose = require("mongoose");

const Seat = require("../models/Seat");
const SeatReservation = require("../models/SeatReservation");

const {
    validateSeatHoldInput
} = require("../utils/seatHoldValidation");

const {
    getValidShowtime
} = require("./seatShowtimeService");

const HOLD_DURATION = 5 * 60 * 1000;

class SeatHoldError extends Error {
    constructor(message, statusCode) {
        super(message);
        this.name = "SeatHoldError";
        this.statusCode = statusCode;
    }
}

async function holdSeats(userId, data) {

    // Validate authenticated user
    if (!mongoose.isObjectIdOrHexString(userId)) {
        throw new SeatHoldError(
            "Authentication required",
            401
        );
    }

    // Validate request data
    const validation = validateSeatHoldInput(data);

    if (!validation.success) {
        throw new SeatHoldError(
            validation.message,
            validation.statusCode
        );
    }

    const { showtimeId, seatIds } = validation.data;

    // Validate showtime
    const result = await getValidShowtime(showtimeId);

    if (!result.success) {
        throw new SeatHoldError(
            result.message,
            result.statusCode
        );
    }

    await SeatReservation.init();

    const session = await mongoose.startSession();

    try {
        return await session.withTransaction(async () => {

            const now = new Date();

            const showtimeObjectId =
                new mongoose.Types.ObjectId(showtimeId);

            // Recheck showtime inside transaction
            const showtime = await mongoose.connection
                .collection("showtimes")
                .findOne(
                    {
                        _id: showtimeObjectId,
                        status: "scheduled",
                        startTime: { $gt: now }
                    },
                    { session }
                );

            if (!showtime) {
                throw new SeatHoldError(
                    "Showtime is not available",
                    409
                );
            }

            // Validate hall
            const hall = await mongoose.connection
                .collection("halls")
                .findOne(
                    {
                        _id: showtime.hallId,
                        status: "active"
                    },
                    { session }
                );

            if (!hall) {
                throw new SeatHoldError(
                    "Hall is not available",
                    409
                );
            }

            // Check selected seats
            const seats = await Seat.find({
                _id: { $in: seatIds },
                hallId: showtime.hallId,
                status: "active"
            }).session(session).lean();

            if (seats.length !== seatIds.length) {
                throw new SeatHoldError(
                    "One or more seats are unavailable",
                    409
                );
            }

            // Calculate expiry time
            const expiresAt = new Date(
                Math.min(
                    now.getTime() + HOLD_DURATION,
                    showtime.startTime.getTime()
                )
            );

            // Acquire seats in a consistent order
            const sortedSeatIds = [...seatIds].sort();

            for (const seatId of sortedSeatIds) {

                await SeatReservation.updateOne(
                    {
                        showtimeId,
                        seatId,
                        status: "held",
                        bookingId: null,
                        expiresAt: {
                            $type: "date",
                            $lte: now
                        }
                    },
                    {
                        $set: {
                            userId,
                            status: "held",
                            expiresAt
                        },
                        $unset: {
                            bookingId: 1
                        }
                    },
                    {
                        upsert: true,
                        session,
                        runValidators: true
                    }
                );
            }

            return {
                success: true,
                message: "Seats held successfully",
                data: {
                    showtimeId,
                    seatIds,
                    expiresAt,
                    totalSeats: seatIds.length
                }
            };

        });

    } catch (error) {

        if (error.code === 11000) {
            throw new SeatHoldError(
                "One or more seats are already reserved",
                409
            );
        }

        throw error;

    } finally {
        await session.endSession();
    }
}

module.exports = {
    holdSeats,
    SeatHoldError,
    HOLD_DURATION
};