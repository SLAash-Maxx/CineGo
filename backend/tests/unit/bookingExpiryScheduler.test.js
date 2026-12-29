const assert = require("node:assert/strict");

const {
    createBookingExpiryScheduler
} = require("../../services/bookingExpiryScheduler");

describe("Booking Expiry Scheduler", function () {

    let scheduler;

    const emptyResult = () => ({
        expiredCount: 0,
        affectedShowtimes: []
    });

    afterEach(function () {
        scheduler?.stop();
        scheduler = null;
    });

    it("should run cleanup immediately after starting", function () {

        let calls = 0;

        scheduler = createBookingExpiryScheduler({
            cleanup: async () => {
                calls++;
                return emptyResult();
            }
        });

        scheduler.start();

        assert.equal(calls, 1);
    });

    it("should prevent duplicate scheduler startup", function () {

        let calls = 0;

        scheduler = createBookingExpiryScheduler({
            cleanup: async () => {
                calls++;
                return emptyResult();
            }
        });

        scheduler.start();
        scheduler.start();

        assert.equal(calls, 1);
    });

    it("should prevent overlapping cleanup operations", async function () {

        let calls = 0;
        let finishCleanup;

        scheduler = createBookingExpiryScheduler({
            cleanup: async () => {
                calls++;

                await new Promise(resolve => {
                    finishCleanup = resolve;
                });

                return emptyResult();
            }
        });

        const firstRun = scheduler.runCleanup();

        try {
            await scheduler.runCleanup();

            assert.equal(calls, 1);
        } finally {
            finishCleanup();
            await firstRun;
        }
    });

    it("should return the cleanup result", async function () {

        const expected = {
            expiredCount: 2,
            affectedShowtimes: ["showtime-1"]
        };

        scheduler = createBookingExpiryScheduler({
            cleanup: async () => expected
        });

        const result = await scheduler.runCleanup();

        assert.deepEqual(result, expected);
    });

    it("should recover after a cleanup failure", async function () {

        let calls = 0;

        scheduler = createBookingExpiryScheduler({
            cleanup: async () => {

                calls++;

                if (calls === 1) {
                    throw new Error("Temporary database error");
                }

                return emptyResult();
            }
        });

        await scheduler.runCleanup();

        const result = await scheduler.runCleanup();

        assert.equal(calls, 2);
        assert.deepEqual(result, emptyResult());
    });

    it("should run cleanup at scheduled intervals", async function () {

        let calls = 0;
        let notify;

        const completed = new Promise(resolve => {
            notify = resolve;
        });

        scheduler = createBookingExpiryScheduler({
            intervalMs: 20,
            cleanup: async () => {

                calls++;

                if (calls >= 2) {
                    notify();
                }

                return emptyResult();
            }
        });

        scheduler.start();

        await completed;

        assert.ok(calls >= 2);
    });

    it("should stop scheduled cleanup safely", async function () {

        let calls = 0;

        scheduler = createBookingExpiryScheduler({
            intervalMs: 20,
            cleanup: async () => {
                calls++;
                return emptyResult();
            }
        });

        scheduler.start();
        scheduler.stop();

        const previousCalls = calls;

        await new Promise(resolve => {
            setTimeout(resolve, 80);
        });

        assert.equal(calls, previousCalls);
    });

    it("should support restarting after stopping", async function () {

        let calls = 0;

        scheduler = createBookingExpiryScheduler({
            cleanup: async () => {
                calls++;
                return emptyResult();
            }
        });

        scheduler.start();
        scheduler.stop();

        await Promise.resolve();

        scheduler.start();

        assert.equal(calls, 2);
    });
});