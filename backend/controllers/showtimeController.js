const mongoose = require("mongoose");
const Showtime = require("../models/Showtime");
const ScheduleLock = require("../models/ShowtimeScheduleLock");
const {
    validateShowtimePayload, isObjectId
} = require("../utils/showtimeValidation");

const respondError = (res, status, message, errors = []) =>
    res.status(status).json({ success: false, message, errors });

async function getRelatedRecords(movieId, hallId) {
    const Movie = mongoose.models.Movie;
    const Hall = mongoose.models.Hall;
    if (!Movie || !Hall) {
        const error = new Error("Movie and Hall modules must be registered before showtimes can be managed.");
        error.status = 503;
        throw error;
    }

    const [movie, hall] = await Promise.all([
        Movie.findById(movieId),
        Hall.findById(hallId).populate("cinemaId")
    ]);

    if (!movie || movie.status === "inactive") {
        const error = new Error("The selected movie does not exist or is inactive.");
        error.status = 400;
        throw error;
    }
    if (!hall || hall.status !== "active") {
        const error = new Error("The selected hall does not exist or is inactive.");
        error.status = 400;
        throw error;
    }
    const cinema = hall.cinemaId;
    if (mongoose.models.Cinema && !cinema) {
        const error = new Error("The selected hall's cinema no longer exists.");
        error.status = 400;
        throw error;
    }
    if (cinema && cinema.status && cinema.status !== "active") {
        const error = new Error("The selected hall belongs to an inactive cinema.");
        error.status = 400;
        throw error;
    }
    return { movie, hall };
}

function emitShowtimeUpdate(req, showtime, action) {
    const io = req.app.get("io");
    if (io) {
        io.to(`showtime:${showtime._id}`).emit("showtime:updated", {
            showtimeId: String(showtime._id),
            action,
            status: showtime.status,
            startTime: showtime.startTime,
            endTime: showtime.endTime,
            ticketPrice: showtime.ticketPrice
        });
    }
}

async function listShowtimes(req, res, additionalFilter = {}) {
    try {
        const filter = { ...additionalFilter };
        if (req.query.movieId && !additionalFilter.movieId) {
            if (!isObjectId(req.query.movieId)) return respondError(res, 400, "Invalid movieId.");
            filter.movieId = req.query.movieId;
        }
        if (req.query.hallId && !additionalFilter.hallId) {
            if (!isObjectId(req.query.hallId)) return respondError(res, 400, "Invalid hallId.");
            filter.hallId = req.query.hallId;
        }
        if (req.query.date) {
            const dateText = String(req.query.date);
            const datePattern = /^\d{4}-\d{2}-\d{2}$/;

            if (!datePattern.test(dateText)) {
                return respondError(res, 400, "Invalid date filter.");
            }

            const [year, month, day] = dateText.split("-").map(Number);

            const calendarDate = new Date(
                Date.UTC(year, month - 1, day)
            );

            if (
                calendarDate.getUTCFullYear() !== year ||
                calendarDate.getUTCMonth() !== month - 1 ||
                calendarDate.getUTCDate() !== day
            ) {
                return respondError(res, 400, "Invalid calendar date.");
            }

            // Sri Lankan local midnight (UTC+05:30).
            const start = new Date(
                `${dateText}T00:00:00+05:30`
            );

            const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

            filter.startTime = {
                ...(filter.startTime || {}),
                $gte: start,
                $lt: end
            };
        }
        if (req.query.status) {
            if (!["scheduled", "cancelled", "completed"].includes(req.query.status)) {
                return respondError(res, 400, "Invalid status filter.");
            }
            filter.status = req.query.status;
        } else if (req.query.admin !== "true") {
            filter.status = "scheduled";
            filter.startTime = { ...(filter.startTime || {}), $gte: new Date() };
        }

        const showtimes = await Showtime.find(filter)
            .populate("movieId", "title duration language posterUrl status")
            .populate({
                path: "hallId",
                select: "name screenType cinemaId status",
                populate: { path: "cinemaId", select: "name location address status" }
            })
            .sort({ startTime: 1 })
            .lean();

        return res.json({
            success: true,
            message: "Showtimes retrieved successfully.",
            data: showtimes
        });
    } catch (error) {
        return respondError(res, 500, "Unable to retrieve showtimes.");
    }
}

async function getShowtime(req, res) {
    if (!isObjectId(req.params.id)) return respondError(res, 400, "Invalid showtime ID.");
    try {
        const showtime = await Showtime.findById(req.params.id)
            .populate("movieId", "title duration language posterUrl status")
            .populate({
                path: "hallId", select: "name screenType cinemaId",
                populate: { path: "cinemaId", select: "name location address" }
            });
        if (!showtime) return respondError(res, 404, "Showtime not found.");
        return res.json({ success: true, message: "Showtime retrieved successfully.", data: showtime });
    } catch {
        return respondError(res, 500, "Unable to retrieve showtime.");
    }
}

async function listByMovie(req, res) {
    if (!isObjectId(req.params.movieId)) {
        return respondError(res, 400, "Invalid movie ID.");
    }
    return listShowtimes(req, res, {
        movieId: req.params.movieId
    });
}

async function listByHall(req, res) {
    if (!isObjectId(req.params.hallId)) {
        return respondError(res, 400, "Invalid hall ID.");
    }
    return listShowtimes(req, res, {
        hallId: req.params.hallId
    });
}

async function createShowtime(req, res) {
    const errors = validateShowtimePayload(req.body);
    if (errors.length) return respondError(res, 400, "Please correct the showtime details.", errors);
    const startTime = new Date(req.body.startTime);
    const endTime = new Date(req.body.endTime);
    if (startTime <= new Date()) return respondError(res, 400, "A new showtime must start in the future.");

    let session;
    try {
        const { movie, hall } = await getRelatedRecords(req.body.movieId, req.body.hallId);
        if (!Number.isFinite(Number(movie.duration)) || Number(movie.duration) <= 0) {
            return respondError(res, 400, "The selected movie has no valid runtime configured.");
        }
        if (Math.abs((endTime - startTime) / 60000 - Number(movie.duration)) > 1) {
            return respondError(res, 400, `Showtime duration must match the movie runtime (${movie.duration} minutes).`);
        }

        await ScheduleLock.updateOne(
            { hallId: hall._id },
            { $setOnInsert: { hallId: hall._id } },
            { upsert: true }
        );

        session = await mongoose.startSession();
        let created;
        await session.withTransaction(async () => {
            await ScheduleLock.updateOne(
                { hallId: hall._id }, { $inc: { revision: 1 } }, { session }
            );
            const overlap = await Showtime.findOne({
                hallId: hall._id,
                status: { $ne: "cancelled" },
                startTime: { $lt: endTime },
                endTime: { $gt: startTime }
            }).session(session);
            if (overlap) {
                const error = new Error("This hall already has a showtime during the selected period.");
                error.status = 409;
                throw error;
            }
            [created] = await Showtime.create([{
                movieId: movie._id,
                hallId: hall._id,
                startTime,
                endTime,
                ticketPrice: Number(req.body.ticketPrice),
                status: "scheduled"
            }], { session });
        });
        await created.populate([
            { path: "movieId", select: "title duration language posterUrl" },
            { path: "hallId", select: "name screenType cinemaId", populate: { path: "cinemaId", select: "name location" } }
        ]);
        emitShowtimeUpdate(req, created, "created");
        return res.status(201).json({ success: true, message: "Showtime created successfully.", data: created });
    } catch (error) {
        const status = error.status || (error.code === 11000 ? 409 :
            (error.name === "ValidationError" || error.name === "CastError" ? 400 : 500));
        return respondError(res, status,
            status < 500 ? error.message : "Unable to create showtime.");
    } finally {
        if (session) await session.endSession();
    }
}

async function updateShowtime(req, res) {
    if (!isObjectId(req.params.id)) return respondError(res, 400, "Invalid showtime ID.");
    const errors = validateShowtimePayload(req.body, { partial: true });
    if (req.body.status !== undefined) errors.push("Use DELETE to cancel a showtime; status cannot be edited directly.");
    if (errors.length) return respondError(res, 400, "Please correct the showtime details.", errors);

    let session;
    try {
        const current = await Showtime.findById(req.params.id);
        if (!current) return respondError(res, 404, "Showtime not found.");
        if (current.status === "cancelled" || current.status === "completed") {
            return respondError(res, 409, "Cancelled or completed showtimes cannot be edited.");
        }

        const next = {
            movieId: req.body.movieId || current.movieId,
            hallId: req.body.hallId || current.hallId,
            startTime: req.body.startTime ? new Date(req.body.startTime) : current.startTime,
            endTime: req.body.endTime ? new Date(req.body.endTime) : current.endTime,
            ticketPrice: req.body.ticketPrice === undefined ? current.ticketPrice : Number(req.body.ticketPrice)
        };
        if (next.startTime <= new Date()) return respondError(res, 400, "A showtime must start in the future.");
        if (next.endTime <= next.startTime) return respondError(res, 400, "endTime must be later than startTime.");

        const { movie, hall } = await getRelatedRecords(next.movieId, next.hallId);
        if (!Number.isFinite(Number(movie.duration)) || Number(movie.duration) <= 0) {
            return respondError(res, 400, "The selected movie has no valid runtime configured.");
        }
        if (Math.abs((next.endTime - next.startTime) / 60000 - Number(movie.duration)) > 1) {
            return respondError(res, 400, `Showtime duration must match the movie runtime (${movie.duration} minutes).`);
        }

        const Booking = mongoose.models.Booking;
        if (Booking && (String(next.startTime) !== String(current.startTime) ||
            String(next.endTime) !== String(current.endTime) ||
            Number(next.ticketPrice) !== Number(current.ticketPrice) ||
            String(next.movieId) !== String(current.movieId) ||
            String(next.hallId) !== String(current.hallId))) {
            const bookings = await Booking.exists({ showtimeId: current._id, bookingStatus: { $ne: "cancelled" } });
            if (bookings) return respondError(res, 409, "This showtime has bookings; schedule, hall, movie and price changes are locked.");
        }

        // Lock both the original and destination halls.
        // Sorting ensures concurrent updates acquire locks in a consistent order.
        const hallIds = [
            ...new Set([
                String(current.hallId),
                String(hall._id)
            ])
        ].sort();

        // Ensure that lock documents exist before starting the transaction.
        for (const hallId of hallIds) {
            await ScheduleLock.updateOne(
                { hallId },
                { $setOnInsert: { hallId } },
                { upsert: true }
            );
        }

        session = await mongoose.startSession();
        let updated;

        await session.withTransaction(async () => {

            // Increment every relevant hall lock inside the transaction.
            for (const hallId of hallIds) {
                await ScheduleLock.updateOne(
                    { hallId },
                    { $inc: { revision: 1 } },
                    { session }
                );
            }

            const overlap = await Showtime.findOne({
                _id: { $ne: current._id },
                hallId: hall._id,
                status: { $ne: "cancelled" },
                startTime: { $lt: next.endTime },
                endTime: { $gt: next.startTime }
            }).session(session);

            if (overlap) {
                const error = new Error(
                    "This hall already has a showtime during the selected period."
                );

                error.status = 409;
                throw error;
            }

            updated = await Showtime.findByIdAndUpdate(
                current._id,
                {
                    ...next,
                    status: current.status
                },
                {
                    new: true,
                    runValidators: true,
                    session
                }
            );
        });
        await updated.populate([
            { path: "movieId", select: "title duration language posterUrl" },
            { path: "hallId", select: "name screenType cinemaId", populate: { path: "cinemaId", select: "name location" } }
        ]);
        emitShowtimeUpdate(req, updated, "updated");
        return res.json({ success: true, message: "Showtime updated successfully.", data: updated });
    } catch (error) {
        const status = error.status || (error.code === 11000 ? 409 :
            (error.name === "ValidationError" || error.name === "CastError" ? 400 : 500));
        return respondError(res, status,
            status < 500 ? error.message : "Unable to update showtime.");
    } finally {
        if (session) await session.endSession();
    }
}

async function cancelShowtime(req, res) {
    if (!isObjectId(req.params.id)) return respondError(res, 400, "Invalid showtime ID.");
    try {
        const showtime = await Showtime.findById(req.params.id);
        if (!showtime) return respondError(res, 404, "Showtime not found.");
        if (showtime.status === "completed") return respondError(res, 409, "Completed showtimes cannot be cancelled.");
        if (showtime.status === "cancelled") {
            return res.json({ success: true, message: "Showtime is already cancelled.", data: showtime });
        }
        const Booking = mongoose.models.Booking;
        if (Booking) {
            const activeBooking = await Booking.exists({
                showtimeId: showtime._id,
                bookingStatus: { $ne: "cancelled" }
            });
            if (activeBooking) {
                return respondError(res, 409, "This showtime has bookings. Coordinate cancellation with the Booking Management member before cancelling it.");
            }
        }
        showtime.status = "cancelled";
        await showtime.save();
        emitShowtimeUpdate(req, showtime, "cancelled");
        return res.json({ success: true, message: "Showtime cancelled successfully.", data: showtime });
    } catch {
        return respondError(res, 500, "Unable to cancel showtime.");
    }
}

module.exports = {
    listShowtimes, getShowtime, listByMovie, listByHall,
    createShowtime, updateShowtime, cancelShowtime
};
