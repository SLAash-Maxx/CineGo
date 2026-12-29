const {
    expirePendingBookings
} = require("./bookingExpiryService");

const CLEANUP_INTERVAL = 60 * 1000;

function createBookingExpiryScheduler({
    cleanup = expirePendingBookings,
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

            const result = await cleanup();

            if (result.expiredCount > 0) {
                console.log(
                    `Expired bookings cancelled: ${result.expiredCount}`
                );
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