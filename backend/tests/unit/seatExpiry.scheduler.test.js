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


    describe("Real-time expiry broadcasts", () => {

        const showtimeA = "507f1f77bcf86cd799439011";
        const showtimeB = "507f1f77bcf86cd799439012";

        let expiryScheduler;
        let events;
        let errors;
        let tick;
        let io;

        function setup(cleanupFn) {

            expiryScheduler = createSeatExpiryScheduler({

                cleanup: cleanupFn,

                io,

                logger: {
                    log() {},
                    error(...args) {
                        errors.push(args);
                    }
                },

                setIntervalFn(callback) {
                    tick = callback;
                    return { unref() {} };
                },

                clearIntervalFn() {}
            });
        }

        beforeEach(() => {

            events = [];
            errors = [];

            io = {
                to(room) {
                    return {
                        emit(event, payload) {
                            events.push({
                                room,
                                event,
                                payload
                            });
                        }
                    };
                }
            };
        });

        afterEach(() => {
            expiryScheduler?.stop();
        });

        it("should broadcast expiry updates to the affected room", async () => {

            setup(async () => ({
                success: true,
                data: {
                    deletedCount: 1,
                    affectedShowtimeIds: [showtimeA]
                }
            }));

            await expiryScheduler.start();

            assert.deepEqual(events, [
                {
                    room: `showtime:${showtimeA}`,
                    event: "seats:updated",
                    payload: {
                        showtimeId: showtimeA,
                        reason: "expiry"
                    }
                }
            ]);
        });

        it("should broadcast once per affected showtime", async () => {

            setup(async () => ({
                success: true,
                data: {
                    deletedCount: 3,
                    affectedShowtimeIds: [
                        showtimeA,
                        showtimeA,
                        showtimeB
                    ]
                }
            }));

            await expiryScheduler.start();

            assert.equal(events.length, 2);

            assert.deepEqual(
                events.map(event => event.room).sort(),
                [
                    `showtime:${showtimeA}`,
                    `showtime:${showtimeB}`
                ].sort()
            );
        });

        it("should not broadcast when no reservations are deleted", async () => {

            setup(async () => ({
                success: true,
                data: {
                    deletedCount: 0,
                    affectedShowtimeIds: []
                }
            }));

            await expiryScheduler.start();

            assert.equal(events.length, 0);
        });

        it("should not broadcast when cleanup fails", async () => {

            setup(async () => {
                throw new Error("Simulated cleanup failure");
            });

            await expiryScheduler.start();

            assert.equal(events.length, 0);
            assert.equal(errors.length, 1);
        });

        it("should continue scheduled cleanup after a broadcast failure", async () => {

            let calls = 0;

            io.to = function (room) {

                if (calls === 1) {
                    throw new Error(
                        "Simulated expiry broadcast failure"
                    );
                }

                return {
                    emit(event, payload) {
                        events.push({
                            room,
                            event,
                            payload
                        });
                    }
                };
            };

            setup(async () => {

                calls++;

                return {
                    success: true,
                    data: {
                        deletedCount: 1,
                        affectedShowtimeIds: [showtimeA]
                    }
                };
            });

            await expiryScheduler.start();

            assert.equal(errors.length, 1);

            await tick();

            assert.equal(calls, 2);
            assert.equal(events.length, 1);
        });

        it("should continue broadcasting to other rooms after one room fails", async () => {

            const originalTo = io.to;

            io.to = function (room) {

                if (room === `showtime:${showtimeA}`) {
                    throw new Error(
                        "Simulated room broadcast failure"
                    );
                }

                return originalTo(room);
            };

            setup(async () => ({
                success: true,
                data: {
                    deletedCount: 2,
                    affectedShowtimeIds: [
                        showtimeA,
                        showtimeB
                    ]
                }
            }));

            await expiryScheduler.start();

            assert.equal(errors.length, 1);
            assert.equal(events.length, 1);

            assert.equal(
                events[0].room,
                `showtime:${showtimeB}`
            );
        });

    });


});