const assert = require("node:assert/strict");
const { mock } = require("node:test");
const Seat = require("../../models/Seat");
const SeatReservation = require("../../models/SeatReservation");

const {
    getSeatAvailability
} = require("../../services/seatAvailabilityService");

describe("Seat Availability Service", () => {

    const hallId = "507f1f77bcf86cd799439011";
    const showtimeId = "507f1f77bcf86cd799439012";

    let seats;
    let reservations;

    beforeEach(() => {
        seats = [
            {
                _id: "seat1",
                row: "A",
                seatNumber: 1,
                seatType: "standard",
                status: "active"
            },
            {
                _id: "seat2",
                row: "A",
                seatNumber: 2,
                seatType: "standard",
                status: "active"
            },
            {
                _id: "seat3",
                row: "A",
                seatNumber: 3,
                seatType: "premium",
                status: "active"
            },
            {
                _id: "seat4",
                row: "A",
                seatNumber: 4,
                seatType: "premium",
                status: "unavailable"
            }
        ];

        reservations = [
            {
                seatId: "seat2",
                status: "booked"
            },
            {
                seatId: "seat3",
                status: "held"
            }
        ];

        mock.method(Seat, "find", () => ({
            select() {
                return this;
            },
            sort() {
                return this;
            },
            async lean() {
                return seats;
            }
        }));

        mock.method(SeatReservation, "find", () => ({
            select() {
                return this;
            },
            async lean() {
                return reservations;
            }
        }));
    });

    afterEach(() => {
        mock.restoreAll();
    });

    it("should return all seats in the hall", async () => {
        const result = await getSeatAvailability(showtimeId, hallId);

        assert.equal(result.length, 4);
    });

    it("should mark a free seat as available", async () => {
        const result = await getSeatAvailability(showtimeId, hallId);

        assert.equal(result[0].availability, "available");
    });

    it("should mark a booked seat as booked", async () => {
        const result = await getSeatAvailability(showtimeId, hallId);

        assert.equal(result[1].availability, "booked");
    });

    it("should mark a held seat as held", async () => {
        const result = await getSeatAvailability(showtimeId, hallId);

        assert.equal(result[2].availability, "held");
    });

    it("should mark a disabled seat as unavailable", async () => {
        const result = await getSeatAvailability(showtimeId, hallId);

        assert.equal(result[3].availability, "unavailable");
    });

    it("should return an empty array for an empty hall", async () => {
        seats = [];
        reservations = [];

        const result = await getSeatAvailability(showtimeId, hallId);

        assert.deepEqual(result, []);
    });

    it("should query seats using the correct hall ID", async () => {
        await getSeatAvailability(showtimeId, hallId);

        const filter = Seat.find.mock.calls[0].arguments[0];

        assert.equal(filter.hallId, hallId);
    });

    it("should filter reservations by showtime and seat IDs", async () => {
        await getSeatAvailability(showtimeId, hallId);

        const filter = SeatReservation.find.mock.calls[0].arguments[0];

        assert.equal(filter.showtimeId, showtimeId);

        assert.deepEqual(
            filter.seatId.$in,
            ["seat1", "seat2", "seat3", "seat4"]
        );
    });

    
        it("should request booked, active and protected held seats", async () => {

            const start = Date.now();

            await getSeatAvailability(showtimeId, hallId);

            const filter =
                SeatReservation.find.mock.calls[0].arguments[0];

            assert.equal(filter.$or.length, 2);

            assert.deepEqual(
                filter.$or[0],
                { status: "booked" }
            );

            const heldFilter = filter.$or[1];

            assert.equal(heldFilter.status, "held");
            assert.equal(heldFilter.$or.length, 3);

            const expiryFilter =
                heldFilter.$or[0].expiresAt.$gt;

            assert.ok(expiryFilter instanceof Date);
            assert.ok(expiryFilter.getTime() >= start);
            assert.ok(expiryFilter.getTime() <= Date.now());

            assert.deepEqual(
                heldFilter.$or[1],
                {
                    bookingId: { $ne: null }
                }
            );

            assert.deepEqual(
                heldFilter.$or[2],
                {
                    expiresAt: {
                        $not: { $type: "date" }
                    }
                }
            );
        });

    });