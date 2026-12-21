const mongoose = require("mongoose");

async function getValidShowtime(showtimeId) {
    if (!mongoose.isObjectIdOrHexString(showtimeId)) {
        return {
            success: false,
            statusCode: 400,
            message: "Invalid showtime ID"
        };
    }

    const showtime = await mongoose.connection
        .collection("showtimes")
        .findOne(
            {
                _id: new mongoose.Types.ObjectId(showtimeId)
            },
            {
                projection: {
                    hallId: 1,
                    startTime: 1,
                    endTime: 1,
                    status: 1
                }
            }
        );

    if (!showtime) {
        return {
            success: false,
            statusCode: 404,
            message: "Showtime not found"
        };
    }

    if (showtime.status !== "scheduled") {
        return {
            success: false,
            statusCode: 409,
            message: "Showtime is not available"
        };
    }

    if (!mongoose.isObjectIdOrHexString(showtime.hallId)) {
        return {
            success: false,
            statusCode: 409,
            message: "Showtime has an invalid hall reference"
        };
    }

    if (
        !(showtime.startTime instanceof Date) ||
        !Number.isFinite(showtime.startTime.getTime())
    ) {
        return {
            success: false,
            statusCode: 409,
            message: "Invalid showtime start time"
        };
    }

    if (showtime.startTime <= new Date()) {
        return {
            success: false,
            statusCode: 409,
            message: "Showtime has already started"
        };
    }

    return {
        success: true,
        data: showtime
    };
}

module.exports = { getValidShowtime };