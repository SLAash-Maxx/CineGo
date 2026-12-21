const SeatReservation = require("../models/SeatReservation");

const mongoose = require("mongoose");
const Seat = require("../models/Seat");

const {
    getValidShowtime
} = require("../services/seatShowtimeService");

const {
    getSeatAvailability
} = require("../services/seatAvailabilityService");

const getSeatsByHall = async (req, res) => {
    const { hallId } = req.params;

    if (!mongoose.isValidObjectId(hallId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid hall ID",
            errors: []
        });
    }

    try {
        const seats = await Seat.find({ hallId })
            .sort({ row: 1, seatNumber: 1 })
            .lean();

        const capacity = seats.filter(
            (seat) => seat.status === "active"
        ).length;

        const unavailableSeats = seats.filter(
            (seat) => seat.status === "unavailable"
        ).length;

        return res.status(200).json({
            success: true,
            message: "Seats retrieved successfully",
            data: seats,
            capacity,
            totalSeats: seats.length,
            unavailableSeats
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve seats",
            errors: []
        });
    }
};

const createSeat = async (req, res) => {
    try {
        const {
            hallId,
            row,
            seatNumber,
            seatType,
            status
        } = req.body || {};

        if (!mongoose.isObjectIdOrHexString(hallId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid hall ID",
                errors: []
            });
        }

        if (
            typeof row !== "string" ||
            !row.trim() ||
            !Number.isSafeInteger(seatNumber) ||
            seatNumber < 1
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid row or seat number",
                errors: []
            });
        }

        // Check whether the hall exists
        const hall = await mongoose.connection
            .collection("halls")
            .findOne(
                { _id: new mongoose.Types.ObjectId(hallId) },
                { projection: { status: 1 } }
            );

        if (!hall) {
            return res.status(404).json({
                success: false,
                message: "Hall not found",
                errors: []
            });
        }

        // Prevent seat creation in inactive halls
        if (hall.status !== "active") {
            return res.status(409).json({
                success: false,
                message: "Cannot create seats in an inactive hall",
                errors: []
            });
        }

        const seat = await Seat.create({
            hallId,
            row: row.trim().toUpperCase(),
            seatNumber,
            seatType,
            status
        });

        return res.status(201).json({
            success: true,
            message: "Seat created successfully",
            data: seat
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Seat already exists in this hall",
                errors: []
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Seat validation failed",
                errors: Object.values(error.errors).map(
                    (item) => item.message
                )
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to create seat",
            errors: []
        });
    }
};

const updateSeat = async (req, res) => {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid seat ID",
            errors: []
        });
    }

    try {
        const { seatType, status } = req.body || {};
        const updates = {};

        if (seatType !== undefined) {
            updates.seatType = seatType;
        }

        if (status !== undefined) {
            updates.status = status;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid fields to update",
                errors: []
            });
        }

        const seat = await Seat.findByIdAndUpdate(
            id,
            { $set: updates },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!seat) {
            return res.status(404).json({
                success: false,
                message: "Seat not found",
                errors: []
            });
        }

        return res.status(200).json({
            success: true,
            message: "Seat updated successfully",
            data: seat
        });

    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Invalid seat details",
                errors: Object.values(error.errors).map(
                    (item) => item.message
                )
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to update seat",
            errors: []
        });
    }
};

const deleteSeat = async (req, res) => {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid seat ID",
            errors: []
        });
    }

    try {
        const seat = await Seat.findById(id);

        if (!seat) {
            return res.status(404).json({
                success: false,
                message: "Seat not found",
                errors: []
            });
        }

        const reservation = await SeatReservation.exists({
            seatId: seat._id
        });

        if (reservation) {
            return res.status(409).json({
                success: false,
                message: "Seat has existing reservations",
                errors: []
            });
        }

        const booking = await mongoose.connection
            .collection("bookings")
            .findOne(
                { seatIds: seat._id },
                { projection: { _id: 1 } }
            );

        if (booking) {
            return res.status(409).json({
                success: false,
                message: "Seat is linked to booking history",
                errors: []
            });
        }

        const result = await Seat.deleteOne({
            _id: seat._id
        });

        if (result.deletedCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Seat not found",
                errors: []
            });
        }

        return res.status(200).json({
            success: true,
            message: "Seat deleted successfully",
            data: { id: seat._id }
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to delete seat",
            errors: []
        });
    }
};

const getSeatById = async (req, res) => {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid seat ID",
            errors: []
        });
    }

    try {
        const seat = await Seat.findById(id).lean();

        if (!seat) {
            return res.status(404).json({
                success: false,
                message: "Seat not found",
                errors: []
            });
        }

        return res.status(200).json({
            success: true,
            message: "Seat retrieved successfully",
            data: seat
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve seat",
            errors: []
        });
    }
};

const getSeatsByShowtime = async (req, res) => {
    try {
        const { showtimeId } = req.params;

        // Validate the selected showtime
        const result = await getValidShowtime(showtimeId);

        if (!result.success) {
            return res.status(result.statusCode).json({
                success: false,
                message: result.message,
                errors: []
            });
        }

        const showtime = result.data;

        // Check that the hall is active
        const hall = await mongoose.connection
            .collection("halls")
            .findOne(
                { _id: new mongoose.Types.ObjectId(showtime.hallId) },
                { projection: { status: 1 } }
            );

        if (!hall) {
            return res.status(404).json({
                success: false,
                message: "Hall not found",
                errors: []
            });
        }

        if (hall.status !== "active") {
            return res.status(409).json({
                success: false,
                message: "Hall is currently inactive",
                errors: []
            });
        }

        // Retrieve seat availability
        const seats = await getSeatAvailability(
            showtimeId,
            showtime.hallId
        );

        const availableSeats = seats.filter(
            (seat) => seat.availability === "available"
        ).length;

        const bookedSeats = seats.filter(
            (seat) => seat.availability === "booked"
        ).length;

        const heldSeats = seats.filter(
            (seat) => seat.availability === "held"
        ).length;

        const unavailableSeats = seats.filter(
            (seat) => seat.availability === "unavailable"
        ).length;

        return res.status(200).json({
            success: true,
            message: "Seat availability retrieved successfully",
            data: seats,
            showtimeId,
            hallId: showtime.hallId,
            totalSeats: seats.length,
            availableSeats,
            bookedSeats,
            heldSeats,
            unavailableSeats
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve seat availability",
            errors: []
        });
    }
};

module.exports = {
    getSeatsByHall,
    getSeatById,
    createSeat,
    updateSeat,
    deleteSeat,
    getSeatsByShowtime
};