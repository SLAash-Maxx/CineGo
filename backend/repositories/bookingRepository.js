const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const Seat = require("../models/Seat");
const SeatReservation = require("../models/SeatReservation");

const { BookingError } = require("../services/bookingService");
const BOOKING_EXPIRY_DURATION = 10 * 60 * 1000;

async function findShowtime(showtimeId) {
    return mongoose.connection
        .collection("showtimes")
        .findOne({
            _id: new mongoose.Types.ObjectId(showtimeId)
        });
}

async function findSeats(seatIds) {
    return Seat.find({
        _id: { $in: seatIds }
    }).lean();
}

async function reserveAndCreateBooking(data) {

    await Booking.init();
    await SeatReservation.init();

    const session = await mongoose.startSession();

    try {
        return await session.withTransaction(async () => {

            const now = new Date();

            const showtime = await mongoose.connection
                .collection("showtimes")
                .findOne({
                    _id: new mongoose.Types.ObjectId(data.showtimeId),
                    status: "scheduled",
                    startTime: { $gt: now }
                }, { session });

            if (!showtime) {
                throw new BookingError(
                    "Showtime is not available",
                    409
                );
            }

            const hall = await mongoose.connection
                .collection("halls")
                .findOne({
                    _id: showtime.hallId,
                    status: "active"
                }, { session });

            if (!hall) {
                throw new BookingError(
                    "Hall is not available",
                    409
                );
            }

            const seats = await Seat.find({
                _id: { $in: data.seatIds },
                hallId: showtime.hallId,
                status: "active"
            }).session(session).lean();

            if (seats.length !== data.seatIds.length) {
                throw new BookingError(
                    "One or more selected seats are unavailable",
                    409
                );
            }

            const ticketPrice = showtime.ticketPrice;

            const totalAmount = Math.round(
                ticketPrice * data.seatIds.length * 100
            ) / 100;

            if (
                !Number.isFinite(ticketPrice) ||
                ticketPrice < 0 ||
                !Number.isFinite(totalAmount)
            ) {
                throw new BookingError(
                    "Invalid booking amount",
                    500
                );
            }

            const expiresAt = new Date(
                Math.min(
                    Date.now() + BOOKING_EXPIRY_DURATION,
                    new Date(showtime.startTime).getTime()
                )
            );

            const [booking] = await Booking.create([{
                userId: data.userId,
                showtimeId: data.showtimeId,
                seatIds: data.seatIds,
                totalAmount,
                paymentStatus: "pending",
                bookingStatus: "pending",
                expiresAt
            }], { session });

            const sortedSeatIds = [...data.seatIds].sort();

            for (const seatId of sortedSeatIds) {

                const result = await SeatReservation.updateOne(
                    {
                        showtimeId: data.showtimeId,
                        seatId,
                        userId: data.userId,
                        status: "held",
                        bookingId: null,
                        expiresAt: { $gt: new Date() }
                    },
                    {
                        $set: {
                            bookingId: booking._id,
                            expiresAt: null
                        }
                    },
                    {
                        session,
                        runValidators: true
                    }
                );

                if (result.modifiedCount !== 1) {
                    throw new BookingError(
                        "Seat hold is invalid or expired",
                        409
                    );
                }
            }

            return booking.toObject();
        });

    } catch (error) {

        if (error.code === 11000) {
            throw new BookingError(
                "Booking reservation conflict",
                409
            );
        }

        throw error;

    } finally {
        await session.endSession();
    }
}

async function findBookingById(bookingId) {
    return Booking.findById(bookingId).lean();
}

function populateTicketDetails(query) {
    return query
        .populate("userId", "name email")
        .populate({
            path: "showtimeId",
            populate: [
                {
                    path: "movieId",
                    select: "title duration language"
                },
                {
                    path: "hallId",
                    select: "name screenType cinemaId",
                    populate: {
                        path: "cinemaId",
                        select: "name location"
                    }
                }
            ]
        })
        .populate("seatIds", "row seatNumber seatType");
}

async function findBookingTicketById(bookingId) {
    return populateTicketDetails(
        Booking.findOne({
            _id: bookingId,
            deletedAt: null
        })
    ).lean();
}

async function findBookingByReference(bookingReference) {
    return populateTicketDetails(
        Booking.findOne({
            bookingReference,
            deletedAt: null
        })
    ).lean();
}

async function checkInBookingRecord({
    bookingId,
    adminUserId,
    checkedInAt
}) {
    const booking = await populateTicketDetails(
        Booking.findOneAndUpdate(
            {
                _id: bookingId,
                bookingStatus: "confirmed",
                paymentStatus: "paid",
                deletedAt: null,
                $or: [
                    { checkInStatus: "not_checked_in" },
                    { checkInStatus: { $exists: false } }
                ]
            },
            {
                $set: {
                    checkInStatus: "checked_in",
                    checkedInAt: checkedInAt || new Date(),
                    checkedInBy: adminUserId
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        )
    ).lean();

    if (!booking) {
        throw new BookingError(
            "Ticket has already been checked in or is no longer eligible",
            409
        );
    }

    return booking;
}

async function findBookingsByUser(userId) {
    return populateTicketDetails(
        Booking.find({
            userId,
            deletedAt: null
        }).sort({ createdAt: -1 })
    ).lean();
}

async function findAllBookings() {
    return populateTicketDetails(
        Booking.find({
            deletedAt: null
        }).sort({ createdAt: -1 })
    ).lean();
}

async function cancelBookingAndReleaseSeats(data) {

    const session = await mongoose.startSession();

    try {
        return await session.withTransaction(async () => {

            const booking = await Booking.findOne({
                _id: data.bookingId,
                bookingStatus: data.expectedStatus,
                deletedAt: null,
                checkInStatus: { $ne: "checked_in" }
            }).session(session);

            if (!booking) {
                throw new BookingError(
                    "Booking status has changed",
                    409
                );
            }

            const showtime = await mongoose.connection
                .collection("showtimes")
                .findOne({
                    _id: booking.showtimeId,
                    startTime: { $gt: new Date() }
                }, { session });

            if (!showtime) {
                throw new BookingError(
                    "Cancellation is no longer available",
                    409
                );
            }

            booking.bookingStatus = "cancelled";
            booking.expiresAt = null;

            if (booking.paymentStatus === "paid") {
                booking.paymentStatus = "refunded";
            }

            await booking.save({ session });

            await SeatReservation.deleteMany(
                {
                    bookingId: booking._id,
                    showtimeId: booking.showtimeId,
                    userId: booking.userId,
                    seatId: { $in: booking.seatIds }
                },
                { session }
            );

            return booking.toObject();
        });

    } finally {
        await session.endSession();
    }
}

async function updateBookingRecord(data) {

    const session = await mongoose.startSession();

    try {
        return await session.withTransaction(async () => {

            const booking = await Booking.findOne({
                _id: data.bookingId,
                ...(data.expectedUserId !== undefined
                    ? { userId: data.expectedUserId }
                    : {}),
                bookingStatus: data.expectedStatus,
                paymentStatus: data.expectedPaymentStatus,
                deletedAt: null
            }).session(session);

            if (!booking) {
                throw new BookingError(
                    "Booking or payment status has changed",
                    409
                );
            }

            if (
                !booking.expiresAt ||
                booking.expiresAt.getTime() <= Date.now()
            ) {
                throw new BookingError(
                    "Booking has expired",
                    409
                );
            }

            const showtime = await mongoose.connection
                .collection("showtimes")
                .findOne({
                    _id: booking.showtimeId,
                    status: "scheduled",
                    startTime: { $gt: new Date() }
                }, { session });

            if (!showtime) {
                throw new BookingError(
                    "Showtime is not available",
                    409
                );
            }

            const result = await SeatReservation.updateMany(
                {
                    bookingId: booking._id,
                    showtimeId: booking.showtimeId,
                    userId: booking.userId,
                    seatId: { $in: booking.seatIds },
                    status: "held",
                    expiresAt: null
                },
                {
                    $set: {
                        status: "booked",
                        expiresAt: null
                    }
                },
                {
                    session,
                    runValidators: true
                }
            );

            if (result.modifiedCount !== booking.seatIds.length) {
                throw new BookingError(
                    "Booking reservations are incomplete",
                    409
                );
            }

            booking.bookingStatus = data.bookingStatus;
            booking.paymentStatus = data.paymentStatus;
            booking.expiresAt = null;

            await booking.save({ session });

            return booking.toObject();
        });

    } finally {
        await session.endSession();
    }
}

async function softDeleteBookingRecord(data) {

    const booking = await Booking.findOneAndUpdate(
        {
            _id: data.bookingId,
            bookingStatus: data.expectedStatus,
            paymentStatus: data.expectedPaymentStatus,
            deletedAt: data.expectedDeletedAt
        },
        {
            $set: {
                deletedAt: data.deletedAt
            }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    ).lean();

    if (!booking) {
        throw new BookingError(
            "Booking status has changed or is already deleted",
            409
        );
    }

    return booking;
}

module.exports = {
    findShowtime,
    findSeats,
    reserveAndCreateBooking,
    findBookingById,
    findBookingTicketById,
    findBookingByReference,
    findBookingsByUser,
    findAllBookings,
    cancelBookingAndReleaseSeats,
    updateBookingRecord,
    softDeleteBookingRecord,
    checkInBookingRecord
};