const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const express = require("express");
const request = require("supertest");

const Seat = require("../../models/Seat");
const SeatReservation = require("../../models/SeatReservation");

const {
    createSeat,
    getSeatById,
    getSeatsByHall,
    updateSeat,
    deleteSeat
} = require("../../controllers/seatController");

const app = express();

app.use(express.json());

// Test-only routes
app.get("/seats/hall/:hallId", getSeatsByHall);
app.get("/seats/:id", getSeatById);
app.post("/seats", createSeat);
app.put("/seats/:id", updateSeat);
app.delete("/seats/:id", deleteSeat);

const describeDatabase =
    process.env.RUN_SEAT_DB_TESTS === "1"
        ? describe
        : describe.skip;

describeDatabase("Seat CRUD Database Testing", function () {
    this.timeout(15000);

    const databaseName =
        "cinego_test_" + new mongoose.Types.ObjectId();

    const hallId = new mongoose.Types.ObjectId();

    function validSeat() {
        return {
            hallId: hallId.toString(),
            row: "A",
            seatNumber: 1,
            seatType: "standard",
            status: "active"
        };
    }

    before(async function () {
        if (mongoose.connection.readyState !== 0) {
            throw new Error("Existing database connection detected");
        }

        await mongoose.connect(
            `mongodb://127.0.0.1:27017/${databaseName}`,
            { serverSelectionTimeoutMS: 5000 }
        );

        assert.equal(mongoose.connection.name, databaseName);

        await Seat.init();
        await SeatReservation.init();
    });

    beforeEach(async function () {
        assert.equal(mongoose.connection.name, databaseName);

        await SeatReservation.deleteMany({});
        await mongoose.connection.collection("bookings").deleteMany({});
        await Seat.deleteMany({});

        await mongoose.connection.collection("halls").deleteMany({});

        await mongoose.connection.collection("halls").insertOne({
            _id: hallId,
            cinemaId: new mongoose.Types.ObjectId(),
            name: "Test Hall",
            screenType: "2D",
            status: "active"
        });
    });

    after(async function () {
        if (
            mongoose.connection.readyState === 1 &&
            mongoose.connection.name === databaseName
        ) {
            try {
                await mongoose.connection.dropDatabase();
            } finally {
                await mongoose.disconnect();
            }
        }
    });

    it("should create a new seat", async () => {
        const response = await request(app)
            .post("/seats")
            .send(validSeat());

        assert.equal(response.status, 201);
        assert.equal(response.body.success, true);
        assert.equal(response.body.data.row, "A");
        assert.equal(await Seat.countDocuments(), 1);
    });

    it("should retrieve a seat by ID", async () => {
        const seat = await Seat.create(validSeat());

        const response = await request(app)
            .get(`/seats/${seat._id}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.data._id, seat._id.toString());
    });

    it("should retrieve seats by hall", async () => {
        await Seat.create(validSeat());

        const response = await request(app)
            .get(`/seats/hall/${hallId}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.data.length, 1);
    });

    it("should update a seat to premium", async () => {
        const seat = await Seat.create(validSeat());

        const response = await request(app)
            .put(`/seats/${seat._id}`)
            .send({ seatType: "premium" });

        assert.equal(response.status, 200);

        const updatedSeat = await Seat.findById(seat._id);

        assert.equal(updatedSeat.seatType, "premium");
    });

    it("should mark a seat as unavailable", async () => {
        const seat = await Seat.create(validSeat());

        const response = await request(app)
            .put(`/seats/${seat._id}`)
            .send({ status: "unavailable" });

        assert.equal(response.status, 200);

        const updatedSeat = await Seat.findById(seat._id);

        assert.equal(updatedSeat.status, "unavailable");
    });


    it("should reject lowercase duplicate seat rows", async () => {
        await Seat.create(validSeat());

        const response = await request(app)
            .post("/seats")
            .send({
                ...validSeat(),
                row: "a"
            });

        assert.equal(response.status, 409);
        assert.equal(response.body.success, false);
        assert.equal(await Seat.countDocuments(), 1);
    });

    it("should reject whitespace duplicate seat rows", async () => {
        await Seat.create(validSeat());

        const response = await request(app)
            .post("/seats")
            .send({
                ...validSeat(),
                row: " A "
            });

        assert.equal(response.status, 409);
        assert.equal(response.body.success, false);
        assert.equal(await Seat.countDocuments(), 1);
    });

    it("should allow the same seat number in different halls", async () => {
        const secondHallId = new mongoose.Types.ObjectId();

        await mongoose.connection.collection("halls").insertOne({
            _id: secondHallId,
            name: "Second Test Hall",
            status: "active"
        });

        await Seat.create(validSeat());

        const response = await request(app)
            .post("/seats")
            .send({
                ...validSeat(),
                hallId: secondHallId.toString()
            });

        assert.equal(response.status, 201);
        assert.equal(response.body.success, true);

        assert.equal(
            await Seat.countDocuments({
                row: "A",
                seatNumber: 1
            }),
            2
        );

        assert.equal(
            await Seat.countDocuments({
                hallId: secondHallId,
                row: "A",
                seatNumber: 1
            }),
            1
        );
    });

    it("should prevent duplicate seats", async () => {
        await Seat.create(validSeat());

        const response = await request(app)
            .post("/seats")
            .send(validSeat());

        assert.equal(response.status, 409);
        assert.equal(await Seat.countDocuments(), 1);
    });

    it("should prevent deletion of reserved seats", async () => {
        const seat = await Seat.create(validSeat());

        await SeatReservation.create({
            showtimeId: new mongoose.Types.ObjectId(),
            seatId: seat._id,
            userId: new mongoose.Types.ObjectId(),
            status: "held",
            expiresAt: new Date(Date.now() + 300000)
        });

        const response = await request(app)
            .delete(`/seats/${seat._id}`);

        assert.equal(response.status, 409);
        assert.ok(await Seat.exists({ _id: seat._id }));
    });

    it("should protect seats linked to booking history", async () => {
        const seat = await Seat.create(validSeat());

        await mongoose.connection.collection("bookings").insertOne({
            seatIds: [seat._id],
            bookingStatus: "confirmed"
        });

        const response = await request(app)
            .delete(`/seats/${seat._id}`);

        assert.equal(response.status, 409);
        assert.ok(await Seat.exists({ _id: seat._id }));
    });

    it("should delete an unused seat", async () => {
        const seat = await Seat.create(validSeat());

        const response = await request(app)
            .delete(`/seats/${seat._id}`);

        assert.equal(response.status, 200);
        assert.equal(await Seat.findById(seat._id), null);
    });

    it("should reject a seat for a missing hall", async () => {
        const data = validSeat();

        data.hallId = new mongoose.Types.ObjectId().toString();

        const response = await request(app)
            .post("/seats")
            .send(data);

        assert.equal(response.status, 404);
        assert.equal(response.body.message, "Hall not found");
        assert.equal(await Seat.countDocuments(), 0);
    });

    it("should reject seats for an inactive hall", async () => {
        await mongoose.connection.collection("halls").updateOne(
            { _id: hallId },
            { $set: { status: "inactive" } }
        );

        const response = await request(app)
            .post("/seats")
            .send(validSeat());

        assert.equal(response.status, 409);
        assert.equal(await Seat.countDocuments(), 0);
    });

    it("should calculate active hall capacity", async () => {
        await Seat.insertMany([
            { ...validSeat(), seatNumber: 1 },
            { ...validSeat(), seatNumber: 2 },
            {
                ...validSeat(),
                seatNumber: 3,
                status: "unavailable"
            }
        ]);

        const response = await request(app)
            .get(`/seats/hall/${hallId}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.capacity, 2);
        assert.equal(response.body.totalSeats, 3);
        assert.equal(response.body.unavailableSeats, 1);
    });

    it("should return zero capacity for an empty hall", async () => {
        const response = await request(app)
            .get(`/seats/hall/${hallId}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.capacity, 0);
        assert.equal(response.body.totalSeats, 0);
        assert.equal(response.body.unavailableSeats, 0);
    });

    it("should recalculate capacity after disabling a seat", async () => {
        const seat = await Seat.create(validSeat());

        const update = await request(app)
            .put(`/seats/${seat._id}`)
            .send({ status: "unavailable" });

        assert.equal(update.status, 200);

        const response = await request(app)
            .get(`/seats/hall/${hallId}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.capacity, 0);
        assert.equal(response.body.totalSeats, 1);
        assert.equal(response.body.unavailableSeats, 1);
    });

    describe("Public showtime seat availability", function () {

        const api = require("../../app");

        let showtimeId;
        let seat;

        beforeEach(async function () {
            assert.equal(mongoose.connection.name, databaseName);

            await mongoose.connection.collection("showtimes")
                .deleteMany({});

            showtimeId = new mongoose.Types.ObjectId();

            await mongoose.connection.collection("showtimes")
                .insertOne({
                    _id: showtimeId,
                    hallId: hallId,
                    movieId: new mongoose.Types.ObjectId(),
                    status: "scheduled",
                    ticketPrice: 1000,
                    startTime: new Date(Date.now() + 3600000),
                    endTime: new Date(Date.now() + 7200000)
                });

            seat = await Seat.create(validSeat());
        });

        function getAvailability(id = showtimeId) {
            return request(api)
                .get(`/api/seats/availability/${id}`);
        }

        it("should reject an invalid showtime ID", async () => {
            const response = await getAvailability("invalid");

            assert.equal(response.status, 400);
            assert.equal(response.body.success, false);
        });

        it("should reject a missing showtime", async () => {
            const missingId = new mongoose.Types.ObjectId();

            const response = await getAvailability(missingId);

            assert.equal(response.status, 404);
            assert.equal(response.body.message, "Showtime not found");
        });

        it("should reject a cancelled showtime", async () => {
            await mongoose.connection.collection("showtimes")
                .updateOne(
                    { _id: showtimeId },
                    { $set: { status: "cancelled" } }
                );

            const response = await getAvailability();

            assert.equal(response.status, 409);
        });

        it("should reject an inactive hall", async () => {
            await mongoose.connection.collection("halls")
                .updateOne(
                    { _id: hallId },
                    { $set: { status: "inactive" } }
                );

            const response = await getAvailability();

            assert.equal(response.status, 409);
        });

        it("should return available seats", async () => {
            const response = await getAvailability();

            assert.equal(response.status, 200);
            assert.equal(response.body.availableSeats, 1);
            assert.equal(response.body.totalSeats, 1);

            assert.equal(
                response.body.data[0].availability,
                "available"
            );
        });

        it("should return booked seats", async () => {
            await SeatReservation.create({
                showtimeId,
                seatId: seat._id,
                userId: new mongoose.Types.ObjectId(),
                bookingId: new mongoose.Types.ObjectId(),
                status: "booked"
            });

            const response = await getAvailability();

            assert.equal(response.status, 200);
            assert.equal(response.body.bookedSeats, 1);
            assert.equal(response.body.data[0].availability, "booked");
            assert.equal(response.body.data[0].userId, undefined);
        });

        it("should return held seats", async () => {
            await SeatReservation.create({
                showtimeId,
                seatId: seat._id,
                userId: new mongoose.Types.ObjectId(),
                status: "held",
                expiresAt: new Date(Date.now() + 300000)
            });

            const response = await getAvailability();

            assert.equal(response.status, 200);
            assert.equal(response.body.heldSeats, 1);
            assert.equal(response.body.data[0].availability, "held");
        });

        it("should ignore expired reservations", async () => {
            await SeatReservation.create({
                showtimeId,
                seatId: seat._id,
                userId: new mongoose.Types.ObjectId(),
                status: "held",
                expiresAt: new Date(Date.now() - 60000)
            });

            const response = await getAvailability();

            assert.equal(response.status, 200);
            assert.equal(response.body.availableSeats, 1);
            assert.equal(response.body.heldSeats, 0);
        });

        it("should return unavailable seats", async () => {
            await Seat.updateOne(
                { _id: seat._id },
                { $set: { status: "unavailable" } }
            );

            const response = await getAvailability();

            assert.equal(response.status, 200);
            assert.equal(response.body.unavailableSeats, 1);

            assert.equal(
                response.body.data[0].availability,
                "unavailable"
            );
        });

        it("should ignore bookings from other showtimes", async () => {
            await SeatReservation.create({
                showtimeId: new mongoose.Types.ObjectId(),
                seatId: seat._id,
                userId: new mongoose.Types.ObjectId(),
                bookingId: new mongoose.Types.ObjectId(),
                status: "booked"
            });

            const response = await getAvailability();

            assert.equal(response.status, 200);
            assert.equal(response.body.availableSeats, 1);
            assert.equal(response.body.bookedSeats, 0);
        });

        // Protect expired reservations linked to bookings
        it("should return expired booking-linked reservations as held", async () => {
            await SeatReservation.create({
                showtimeId,
                seatId: seat._id,
                userId: new mongoose.Types.ObjectId(),
                bookingId: new mongoose.Types.ObjectId(),
                status: "held",
                expiresAt: new Date(Date.now() - 60000)
            });

            const response = await getAvailability();

            assert.equal(response.status, 200);
            assert.equal(response.body.availableSeats, 0);
            assert.equal(response.body.heldSeats, 1);

            assert.equal(
                response.body.data[0].availability,
                "held"
            );
        });

        // Protect reservations with null expiry
        it("should return reservations with null expiry as held", async () => {
            await SeatReservation.create({
                showtimeId,
                seatId: seat._id,
                userId: new mongoose.Types.ObjectId(),
                status: "held",
                expiresAt: null
            });

            const response = await getAvailability();

            assert.equal(response.status, 200);
            assert.equal(response.body.availableSeats, 0);
            assert.equal(response.body.heldSeats, 1);

            assert.equal(
                response.body.data[0].availability,
                "held"
            );
        });

        // Protect reservations with missing expiry
        it("should return reservations with missing expiry as held", async () => {
            await SeatReservation.collection.insertOne({
                showtimeId,
                seatId: seat._id,
                userId: new mongoose.Types.ObjectId(),
                status: "held"
            });

            const response = await getAvailability();

            assert.equal(response.status, 200);
            assert.equal(response.body.availableSeats, 0);
            assert.equal(response.body.heldSeats, 1);

            assert.equal(
                response.body.data[0].availability,
                "held"
            );
        });

    });

});