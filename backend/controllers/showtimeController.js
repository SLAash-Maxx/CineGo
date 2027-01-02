const mongoose = require("mongoose");
const Showtime = require("../models/Showtime");
const ScheduleLock = require("../models/ShowtimeScheduleLock");
const {
    VALID_STATUSES,
    VALID_SORT_FIELDS,
    parseSriLankaDateRange,
    validateShowtimePayload,
    validateBulkShowtimePayload,
    findInternalOverlaps,
    isObjectId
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
    if (!io) return;

    const payload = {
        showtimeId: showtime?._id ? String(showtime._id) : null,
        action,
        status: showtime?.status,
        startTime: showtime?.startTime,
        endTime: showtime?.endTime,
        ticketPrice: showtime?.ticketPrice
    };

    if (showtime?._id) {
        io.to(`showtime:${showtime._id}`).emit("showtime:updated", payload);
    }
    io.to("showtimes:schedule").emit("showtime:updated", payload);
}

function getSriLankaTodayRange() {
    const todayKey = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Colombo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
    return parseSriLankaDateRange(todayKey);
}

async function listShowtimes(req, res, additionalFilter = {}) {
    try {
        const filter = { ...additionalFilter };
        const isAdmin = req.query.admin === "true";

        if (req.query.movieId && !additionalFilter.movieId) {
            if (!isObjectId(req.query.movieId)) return respondError(res, 400, "Invalid movieId.");
            filter.movieId = req.query.movieId;
        }
        if (req.query.hallId && !additionalFilter.hallId) {
            if (!isObjectId(req.query.hallId)) return respondError(res, 400, "Invalid hallId.");
            filter.hallId = req.query.hallId;
        }
        if (req.query.cinemaId) {
            if (!isObjectId(req.query.cinemaId)) return respondError(res, 400, "Invalid cinemaId.");
            const Hall = mongoose.models.Hall;
            if (Hall) {
                const cinemaHalls = await Hall.find({ cinemaId: req.query.cinemaId }).select("_id").lean();
                if (cinemaHalls.length === 0) {
                    return res.json({
                        success: true,
                        message: "Showtimes retrieved successfully.",
                        data: []
                    });
                }
                const cinemaHallIds = cinemaHalls.map((h) => String(h._id));
                if (filter.hallId) {
                    if (!cinemaHallIds.includes(String(filter.hallId))) {
                        return res.json({
                            success: true,
                            message: "Showtimes retrieved successfully.",
                            data: []
                        });
                    }
                } else {
                    filter.hallId = { $in: cinemaHalls.map((h) => h._id) };
                }
            }
        }

        if (req.query.date) {
            const parsed = parseSriLankaDateRange(req.query.date);
            if (parsed.error) return respondError(res, 400, parsed.error);
            filter.startTime = {
                ...(filter.startTime || {}),
                $gte: parsed.start,
                $lt: parsed.end
            };
        }

        if (req.query.minPrice !== undefined && req.query.minPrice !== "") {
            const minPrice = Number(req.query.minPrice);
            if (!Number.isFinite(minPrice) || minPrice < 0) {
                return respondError(res, 400, "Invalid minPrice filter.");
            }
            filter.ticketPrice = { ...(filter.ticketPrice || {}), $gte: minPrice };
        }

        if (req.query.maxPrice !== undefined && req.query.maxPrice !== "") {
            const maxPrice = Number(req.query.maxPrice);
            if (!Number.isFinite(maxPrice) || maxPrice < 0) {
                return respondError(res, 400, "Invalid maxPrice filter.");
            }
            if (filter.ticketPrice?.$gte !== undefined && maxPrice < filter.ticketPrice.$gte) {
                return respondError(res, 400, "maxPrice cannot be less than minPrice.");
            }
            filter.ticketPrice = { ...(filter.ticketPrice || {}), $lte: maxPrice };
        }

        if (req.query.status) {
            if (!VALID_STATUSES.includes(req.query.status)) {
                return respondError(res, 400, "Invalid status filter.");
            }
            if (!isAdmin && req.query.status !== "scheduled") {
                return respondError(res, 400, "Public showtime queries only support scheduled showtimes.");
            }
            filter.status = req.query.status;
        }

        if (!isAdmin) {
            filter.status = "scheduled";
            const now = new Date();
            if (filter.startTime?.$gte) {
                filter.startTime.$gte = filter.startTime.$gte > now ? filter.startTime.$gte : now;
            } else {
                filter.startTime = { ...(filter.startTime || {}), $gte: now };
            }
        }

        let sortSpec = VALID_SORT_FIELDS.startTime;
        if (req.query.sort) {
            if (!VALID_SORT_FIELDS[req.query.sort]) {
                return respondError(res, 400, "Invalid sort parameter.");
            }
            sortSpec = VALID_SORT_FIELDS[req.query.sort];
        }

        const showtimes = await Showtime.find(filter)
            .populate("movieId", "title duration language posterUrl status")
            .populate({
                path: "hallId",
                select: "name screenType cinemaId status",
                populate: { path: "cinemaId", select: "name location address status" }
            })
            .sort(sortSpec)
            .lean();

        return res.json({
            success: true,
            message: "Showtimes retrieved successfully.",
            data: showtimes
        });
    } catch {
        return respondError(res, 500, "Unable to retrieve showtimes.");
    }
}

async function getShowtimeStats(req, res) {
    try {
        const now = new Date();
        const { start: todayStart, end: todayEnd } = getSriLankaTodayRange();

        const [statusGroups, todayScheduled, upcomingScheduled, pastPendingCompletion] = await Promise.all([
            Showtime.aggregate([
                {
                    $group: {
                        _id: "$status",
                        count: { $sum: 1 },
                        avgPrice: { $avg: "$ticketPrice" }
                    }
                }
            ]),
            Showtime.countDocuments({
                status: "scheduled",
                startTime: { $gte: todayStart, $lt: todayEnd }
            }),
            Showtime.countDocuments({
                status: "scheduled",
                startTime: { $gte: now }
            }),
            Showtime.countDocuments({
                status: "scheduled",
                endTime: { $lte: now }
            })
        ]);

        const counts = { scheduled: 0, cancelled: 0, completed: 0 };
        let averageTicketPrice = 0;

        for (const group of statusGroups) {
            if (Object.prototype.hasOwnProperty.call(counts, group._id)) {
                counts[group._id] = group.count;
            }
            if (group._id === "scheduled" && Number.isFinite(group.avgPrice)) {
                averageTicketPrice = Math.round(group.avgPrice * 100) / 100;
            }
        }

        return res.json({
            success: true,
            message: "Showtime statistics retrieved successfully.",
            data: {
                total: counts.scheduled + counts.cancelled + counts.completed,
                ...counts,
                todayScheduled,
                upcomingScheduled,
                pastPendingCompletion,
                averageTicketPrice
            }
        });
    } catch {
        return respondError(res, 500, "Unable to retrieve showtime statistics.");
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

async function bulkCreateShowtimes(req, res) {
    const errors = validateBulkShowtimePayload(req.body);
    if (errors.length) {
        return respondError(res, 400, "Please correct the bulk showtime details.", errors);
    }

    const now = new Date();
    let session;
    try {
        const { movie, hall } = await getRelatedRecords(req.body.movieId, req.body.hallId);
        const durationMinutes = Number(movie.duration);
        if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
            return respondError(res, 400, "The selected movie has no valid runtime configured.");
        }

        const slots = req.body.startTimes.map((raw) => {
            const startTime = new Date(raw);
            const endTime = new Date(startTime.getTime() + durationMinutes * 60000);
            return { startTime, endTime };
        });

        if (slots.some((slot) => slot.startTime <= now)) {
            return respondError(res, 400, "All bulk showtimes must start in the future.");
        }

        const internalConflict = findInternalOverlaps(slots);
        if (internalConflict) {
            return respondError(
                res,
                409,
                "Two or more showtimes in this bulk request overlap each other."
            );
        }

        await ScheduleLock.updateOne(
            { hallId: hall._id },
            { $setOnInsert: { hallId: hall._id } },
            { upsert: true }
        );

        session = await mongoose.startSession();
        let createdDocs = [];
        await session.withTransaction(async () => {
            await ScheduleLock.updateOne(
                { hallId: hall._id },
                { $inc: { revision: 1 } },
                { session }
            );

            const overlapQuery = {
                hallId: hall._id,
                status: { $ne: "cancelled" },
                $or: slots.map((slot) => ({
                    startTime: { $lt: slot.endTime },
                    endTime: { $gt: slot.startTime }
                }))
            };

            const existingConflict = await Showtime.findOne(overlapQuery).session(session);
            if (existingConflict) {
                const error = new Error(
                    "One or more selected slots conflict with an existing showtime in this hall."
                );
                error.status = 409;
                throw error;
            }

            const docsToInsert = slots.map((slot) => ({
                movieId: movie._id,
                hallId: hall._id,
                startTime: slot.startTime,
                endTime: slot.endTime,
                ticketPrice: Number(req.body.ticketPrice),
                status: "scheduled"
            }));

            createdDocs = await Showtime.insertMany(docsToInsert, { session });
        });

        const populated = await Showtime.find({
            _id: { $in: createdDocs.map((doc) => doc._id) }
        })
            .populate("movieId", "title duration language posterUrl")
            .populate({
                path: "hallId",
                select: "name screenType cinemaId",
                populate: { path: "cinemaId", select: "name location" }
            })
            .sort({ startTime: 1 });

        emitShowtimeUpdate(req, null, "bulk_created");

        return res.status(201).json({
            success: true,
            message: `${populated.length} showtime(s) created successfully.`,
            data: populated
        });
    } catch (error) {
        const status = error.status || (error.code === 11000 ? 409 :
            (error.name === "ValidationError" || error.name === "CastError" ? 400 : 500));
        return respondError(res, status,
            status < 500 ? error.message : "Unable to bulk create showtimes.");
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
        if (current.startTime <= new Date()) {
            return respondError(res, 409, "Showtimes that have already started cannot be edited.");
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
        if (Booking && (next.startTime.getTime() !== current.startTime.getTime() ||
            next.endTime.getTime() !== current.endTime.getTime() ||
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

async function completeShowtime(req, res) {
    if (!isObjectId(req.params.id)) return respondError(res, 400, "Invalid showtime ID.");
    try {
        const showtime = await Showtime.findById(req.params.id);
        if (!showtime) return respondError(res, 404, "Showtime not found.");
        if (showtime.status === "cancelled") {
            return respondError(res, 409, "Cancelled showtimes cannot be marked as completed.");
        }
        if (showtime.status === "completed") {
            return res.json({ success: true, message: "Showtime is already completed.", data: showtime });
        }
        if (showtime.endTime > new Date()) {
            return respondError(res, 409, "A showtime can only be marked completed after it has ended.");
        }
        showtime.status = "completed";
        await showtime.save();
        emitShowtimeUpdate(req, showtime, "completed");
        return res.json({ success: true, message: "Showtime marked as completed.", data: showtime });
    } catch {
        return respondError(res, 500, "Unable to complete showtime.");
    }
}

async function syncCompletedShowtimes(req, res) {
    try {
        const now = new Date();
        const result = await Showtime.updateMany(
            { status: "scheduled", endTime: { $lte: now } },
            { $set: { status: "completed" } }
        );

        const modifiedCount = result.modifiedCount || 0;
        if (modifiedCount > 0) {
            emitShowtimeUpdate(req, null, "synced_completed");
        }

        return res.json({
            success: true,
            message: modifiedCount > 0
                ? `${modifiedCount} past showtime(s) marked as completed.`
                : "All past showtimes are already up to date.",
            data: { modifiedCount }
        });
    } catch {
        return respondError(res, 500, "Unable to sync completed showtimes.");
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
    listShowtimes,
    getShowtimeStats,
    getShowtime,
    listByMovie,
    listByHall,
    createShowtime,
    bulkCreateShowtimes,
    updateShowtime,
    completeShowtime,
    syncCompletedShowtimes,
    cancelShowtime
};
