const assert = require("node:assert/strict");

const {
    createSeatExpiryScheduler,
    CLEANUP_INTERVAL
} = require("../../services/seatExpiryScheduler");

describe("Seat Expiry Scheduler", () => {

    let scheduler;
    let scheduledCallback;
    let scheduledInterval;
    let cleanupCalls;
    let timerCalls;
    let clearCalls;
    let errorMessages;
    let cleanup;

    const timer = {
        unref() {}
    };

    beforeEach(() => {

        cleanupCalls = 0;
        timerCalls = 0;
        clearCalls = 0;
        errorMessages = [];

        cleanup = async () => {
            cleanupCalls++;

            return {
                success: true,
                data: {
                    deletedCount: 0
                }
            };
        };

        scheduler = createSeatExpiryScheduler({

            cleanup: () => cleanup(),

            logger: {
                log() {},
                error(...args) {
                    errorMessages.push(args);
                }
            },

            setIntervalFn(callback, interval) {
                timerCalls++;
                scheduledCallback = callback;
                scheduledInterval = interval;

                return timer;
            },

            clearIntervalFn(value) {
                assert.equal(value, timer);
                clearCalls++;
            }
        });
    });

    afterEach(() => {
        scheduler.stop();
    });

    it("should run cleanup immediately after starting", async () => {

        await scheduler.start();

        assert.equal(cleanupCalls, 1);
    });

    it("should schedule cleanup every sixty seconds", async () => {

        await scheduler.start();

        assert.equal(CLEANUP_INTERVAL, 60000);
        assert.equal(scheduledInterval, 60000);
    });

    it("should run cleanup at each scheduled interval", async () => {

        await scheduler.start();

        await scheduledCallback();
        await scheduledCallback();

        assert.equal(cleanupCalls, 3);
    });

    it("should prevent duplicate scheduler instances", async () => {

        await scheduler.start();
        await scheduler.start();

        assert.equal(timerCalls, 1);
        assert.equal(cleanupCalls, 1);
    });

    it("should prevent overlapping cleanup operations", async () => {

        let finishCleanup;

        cleanup = () => {
            cleanupCalls++;

            return new Promise((resolve) => {
                finishCleanup = resolve;
            });
        };

        const firstCleanup = scheduler.start();

        await scheduledCallback();

        assert.equal(cleanupCalls, 1);

        finishCleanup({
            success: true,
            data: {
                deletedCount: 0
            }
        });

        await firstCleanup;
    });

    it("should recover after a cleanup failure", async () => {

        cleanup = async () => {
            cleanupCalls++;

            if (cleanupCalls === 1) {
                throw new Error("Temporary database error");
            }

            return {
                success: true,
                data: {
                    deletedCount: 0
                }
            };
        };

        await scheduler.start();

        assert.equal(errorMessages.length, 1);

        await scheduledCallback();

        assert.equal(cleanupCalls, 2);
        assert.equal(errorMessages.length, 1);
    });

    it("should stop the scheduled cleanup safely", async () => {

        await scheduler.start();

        scheduler.stop();
        scheduler.stop();

        assert.equal(clearCalls, 1);
    });

});