const SeatReservation = require("../models/SeatReservation");

class SeatExpiryError extends Error {
    constructor(message, statusCode) {
        super(message);
        this.name = "SeatExpiryError";
        this.statusCode = statusCode;
    }
}

async function cleanupExpiredHolds(now = new Date()) {

    // Validate cleanup reference time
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

    // Delete only expired temporary holds
    const result = await SeatReservation.deleteMany({
        status: "held",
        bookingId: null,
        expiresAt: {
            $type: "date",
            $lte: cutoff
        }
    });

    return {
        success: true,
        message: "Expired seat holds cleaned successfully",
        data: {
            deletedCount: result.deletedCount,
            cutoffTime: cutoff
        }
    };
}

module.exports = {
    cleanupExpiredHolds,
    SeatExpiryError
};