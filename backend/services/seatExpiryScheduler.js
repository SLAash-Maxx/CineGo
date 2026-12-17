const {
    cleanupExpiredHolds
} = require("./seatExpiryService");

const CLEANUP_INTERVAL = 60 * 1000;

function createSeatExpiryScheduler({
    cleanup = cleanupExpiredHolds,
    intervalMs = CLEANUP_INTERVAL,
    logger = console,
    setIntervalFn = setInterval,
    clearIntervalFn = clearInterval
} = {}) {

    let timer = null;
    let running = false;

    async function runCleanup() {

        // Prevent overlapping cleanup operations
        if (running) {
            return;
        }

        running = true;

        try {
            const result = await cleanup();

            const deletedCount = result.data.deletedCount;

            if (deletedCount > 0) {
                logger.log(
                    `Expired seat holds released: ${deletedCount}`
                );
            }

        } catch (error) {

            logger.error(
                "Seat expiry cleanup failed:",
                error.message
            );

        } finally {

            running = false;

        }
    }

    function start() {

        // Prevent duplicate schedulers
        if (timer !== null) {
            return;
        }

        timer = setIntervalFn(
            runCleanup,
            intervalMs
        );

        if (typeof timer.unref === "function") {
            timer.unref();
        }

        // Run cleanup immediately after startup
        return runCleanup();
    }

    function stop() {

        if (timer !== null) {
            clearIntervalFn(timer);
            timer = null;
        }
    }

    return {
        start,
        stop
    };
}

module.exports = {
    createSeatExpiryScheduler,
    CLEANUP_INTERVAL
};