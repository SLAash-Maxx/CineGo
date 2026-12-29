const {
    expirePendingBookings
} = require("./bookingExpiryService");

const {
    emitBookingUpdate
} = require("../sockets/bookingEvents");

const CLEANUP_INTERVAL = 60 * 1000;

function createBookingExpiryScheduler({
    cleanup = expirePendingBookings,
    io = null,
    intervalMs = CLEANUP_INTERVAL
} = {}) {

    let timer = null;
    let running = false;

    async function runCleanup() {

        if (running) {
            return;
        }

        running = true;

        try {

           const notifiedShowtimes = new Set();

            function notifyShowtime(showtimeId) {

                const normalizedId = String(showtimeId).toLowerCase();

                const emitted = emitBookingUpdate(
                    io,
                    normalizedId,
                    "expired"
                );

                if (emitted) {
                    notifiedShowtimes.add(normalizedId);
                }
            }

            const result = await cleanup(
                new Date(),
                { onExpired: notifyShowtime }
            );

            if (result.expiredCount > 0) {

                console.log(
                    `Expired bookings cancelled: ${result.expiredCount}`
                );

                const affectedShowtimes = new Set(
                    result.affectedShowtimes || []
                );

                for (const showtimeId of affectedShowtimes) {

                    if (!notifiedShowtimes.has(String(showtimeId).toLowerCase())) {
                        notifyShowtime(showtimeId);
                    }
                }
            }

            return result;

        } catch (error) {

            console.error(
                "Booking expiry cleanup failed:",
                error.message
            );

        } finally {
            running = false;
        }
    }

    function start() {

        if (timer !== null) {
            return;
        }

        timer = setInterval(() => {
            void runCleanup();
        }, intervalMs);

        void runCleanup();
    }

    function stop() {

        if (timer !== null) {
            clearInterval(timer);
            timer = null;
        }
    }

    return {
        start,
        stop,
        runCleanup
    };
}

module.exports = {
    createBookingExpiryScheduler
};