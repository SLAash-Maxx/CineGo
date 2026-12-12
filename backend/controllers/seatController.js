const mongoose = require("mongoose");
const Seat = require("../models/Seat");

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

        return res.status(200).json({
            success: true,
            message: "Seats retrieved successfully",
            data: seats
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve seats",
            errors: []
        });
    }
};

module.exports = { getSeatsByHall };