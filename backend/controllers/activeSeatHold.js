const SeatReservation = require("../models/SeatReservation");
const { getValidShowtime } = require("../services/seatShowtimeService");

async function getActiveSeatHold(req, res, next) {
    res.set("Cache-Control", "private, no-store");
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({ success: false, message: "Login required", errors: [] });
        }

        const { showtimeId } = req.params;
        const show = await getValidShowtime(showtimeId);
        if (!show.success) {
            return res.status(show.statusCode).json({
                success: false, message: show.message, errors: []
            });
        }

        const rows = await SeatReservation.find({
            userId,
            showtimeId,
            status: "held",
            bookingId: null,
            expiresAt: { $gt: new Date() }
        }).select("seatId expiresAt -_id").sort({ expiresAt: -1, seatId: 1 }).lean();

        // A hold request assigns one deadline to all its seats. Never extend
        // an older hold by combining seats with different deadlines.
        const deadline = rows[0]?.expiresAt;
        if (!deadline || deadline.getTime() <= Date.now()) {
            return res.json({ success: true, data: null });
        }

        const seatIds = rows
            .filter(row => row.expiresAt.getTime() === deadline.getTime())
            .map(row => String(row.seatId));

        return res.json({
            success: true,
            data: { showtimeId, seatIds, totalSeats: seatIds.length, expiresAt: deadline.toISOString() }
        });
    } catch (error) {
        return next(error);
    }
}

module.exports = { getActiveSeatHold };
