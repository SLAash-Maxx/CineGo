const {
    emitSeatUpdate
} = require("../sockets/seatEvents");

const {
    holdSeats,
    SeatHoldError
} = require("../services/seatHoldService");

const {
    releaseSeats,
    SeatReleaseError
} = require("../services/seatReleaseService");

const holdSelectedSeats = async (req, res) => {

    try {

        const userId = req.user?.id;

        const result = await holdSeats(
            userId,
            req.body
        );

        if (result.success) {

            emitSeatUpdate(
                req.app.get("io"),
                result.data.showtimeId,
                "hold"
            );
        }

        return res.status(200).json(result);

    } catch (error) {

        if (error instanceof SeatHoldError) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message,
                errors: []
            });
        }

        console.error(
            "Seat hold failed:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Failed to hold selected seats",
            errors: []
        });
    }
};

const releaseSelectedSeats = async (req, res) => {

    try {

        const userId = req.user?.id;

        const result = await releaseSeats(
            userId,
            req.body
        );
        if (
            result.success &&
            result.data.releasedSeats > 0
        ) {
            emitSeatUpdate(
                req.app.get("io"),
                result.data.showtimeId,
                "release"
            );
        }

        return res.status(200).json(result);

    } catch (error) {

        if (error instanceof SeatReleaseError) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message,
                errors: []
            });
        }

        console.error(
            "Seat release failed:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Failed to release selected seats",
            errors: []
        });
    }
};

module.exports = {
    holdSelectedSeats,
    releaseSelectedSeats
};