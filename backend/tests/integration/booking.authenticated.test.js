const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const request = require("supertest");

const User = require("../../models/User");
const Booking = require("../../models/Booking");
const Seat = require("../../models/Seat");
const SeatReservation = require("../../models/SeatReservation");

const app = require("../../app");

const runTests =
    process.env.RUN_BOOKING_AUTH_TESTS === "1";

const describeDB = runTests
    ? describe
    : describe.skip;

describeDB("Authenticated Booking API Tests", function () {

    this.timeout(30000);

    const testDatabase =
        `cinego_booking_auth_test_${process.pid}_${Date.now()}`;

    const mongoUri =
        `mongodb://127.0.0.1:27018/${testDatabase}` +
        "?replicaSet=rs0&directConnection=true";

    const testSecret =
        require("node:crypto").randomBytes(32).toString("hex");

    const objectId = () =>
        new mongoose.Types.ObjectId();

    let originalSecret;
    let connected = false;

    let customer;
    let anotherCustomer;
    let admin;
    let inactiveUser;

    let hallId;
    let showtimeId;
    let seatA;
    let seatB;

    before(async function () {

        assert.equal(
            mongoose.connection.readyState,
            0
        );

        originalSecret = process.env.JWT_SECRET;
        process.env.JWT_SECRET = testSecret;

        await mongoose.connect(mongoUri, {
            serverSelectionTimeoutMS: 5000
        });

        connected = true;

        await User.createIndexes();
        await Booking.createIndexes();
        await Seat.createIndexes();
        await SeatReservation.createIndexes();
    });

    beforeEach(async function () {

        await SeatReservation.deleteMany({});
        await Booking.deleteMany({});
        await Seat.deleteMany({});
        await User.deleteMany({});

        await mongoose.connection
            .collection("halls")
            .deleteMany({});

        await mongoose.connection
            .collection("showtimes")
            .deleteMany({});

        customer = await User.create({
            name: "Booking Customer",
            email: "customer@example.test",
            passwordHash: "test-fixture-only",
            role: "customer",
            status: "active"
        });

        anotherCustomer = await User.create({
            name: "Another Customer",
            email: "another@example.test",
            passwordHash: "test-fixture-only",
            role: "customer",
            status: "active"
        });

        admin = await User.create({
            name: "Booking Admin",
            email: "admin@example.test",
            passwordHash: "test-fixture-only",
            role: "admin",
            status: "active"
        });

        inactiveUser = await User.create({
            name: "Inactive Customer",
            email: "inactive@example.test",
            passwordHash: "test-fixture-only",
            role: "customer",
            status: "inactive"
        });

        hallId = objectId();
        showtimeId = objectId();

        await mongoose.connection
            .collection("halls")
            .insertOne({
                _id: hallId,
                name: "Authenticated Booking Hall",
                status: "active"
            });

        await mongoose.connection
            .collection("showtimes")
            .insertOne({
                _id: showtimeId,
                hallId,
                status: "scheduled",
                startTime: new Date(
                    Date.now() + 3600000
                ),
                ticketPrice: 1500
            });

        seatA = await Seat.create({
            hallId,
            row: "A",
            seatNumber: 1,
            seatType: "standard",
            status: "active"
        });

        seatB = await Seat.create({
            hallId,
            row: "A",
            seatNumber: 2,
            seatType: "standard",
            status: "active"
        });
    });

    after(async function () {

        try {

            if (connected) {

                try {

                    assert.equal(
                        mongoose.connection.name,
                        testDatabase
                    );

                    await mongoose.connection.dropDatabase();

                } finally {

                    await mongoose.disconnect();
                }
            }

        } finally {

            if (originalSecret === undefined) {

                delete process.env.JWT_SECRET;

            } else {

                process.env.JWT_SECRET =
                    originalSecret;
            }
        }
    });

    function tokenFor(user, expiresIn = "1h") {

        return jwt.sign(
            {},
            testSecret,
            {
                subject: String(user._id),
                algorithm: "HS256",
                expiresIn
            }
        );
    }

    function authorization(user) {

        return `Bearer ${tokenFor(user)}`;
    }

    async function holdSeat(
        seat,
        owner = customer
    ) {

        return SeatReservation.create({
            showtimeId,
            seatId: seat._id,
            userId: owner._id,
            status: "held",
            expiresAt: new Date(
                Date.now() + 300000
            )
        });
    }

    async function createCustomerBooking(
        owner = customer,
        seats = [seatA]
    ) {

        for (const seat of seats) {
            await holdSeat(seat, owner);
        }

        const response = await request(app)
            .post("/api/bookings")
            .set("Authorization", authorization(owner))
            .send(bookingPayload(seats));

        assert.equal(
            response.status,
            201,
            JSON.stringify(response.body)
        );

        const booking = await Booking.findOne({
            userId: owner._id,
            showtimeId
        });

        assert.ok(booking);

        return booking;
    }

    function bookingPayload(seats = [seatA]) {

        return {
            showtimeId: String(showtimeId),
            seatIds: seats.map(
                seat => String(seat._id)
            )
        };
    }

    it("should create a booking using actual JWT authentication", async function () {

        await holdSeat(seatA);

        const response = await request(app)
            .post("/api/bookings")
            .set(
                "Authorization",
                authorization(customer)
            )
            .send(bookingPayload());

        assert.equal(
            response.status,
            201,
            JSON.stringify(response.body)
        );

        assert.equal(
            response.body.success,
            true
        );

        const booking = await Booking.findOne({
            userId: customer._id,
            showtimeId
        });

        assert.ok(booking);
        assert.equal(booking.totalAmount, 1500);
        assert.equal(booking.bookingStatus, "pending");
        assert.equal(booking.paymentStatus, "pending");

        assert.equal(
            await SeatReservation.countDocuments({
                bookingId: booking._id,
                userId: customer._id,
                status: "held"
            }),
            1
        );
    });

    describe("Authentication Security", function () {

        it("should reject booking creation without a JWT", async function () {

            await holdSeat(seatA);

            const response = await request(app)
                .post("/api/bookings")
                .send(bookingPayload());

            assert.equal(response.status, 401);
            assert.equal(await Booking.countDocuments({}), 0);
        });

        it("should reject an invalid JWT", async function () {

            await holdSeat(seatA);

            const response = await request(app)
                .post("/api/bookings")
                .set("Authorization", "Bearer invalid-token")
                .send(bookingPayload());

            assert.equal(response.status, 401);
            assert.equal(await Booking.countDocuments({}), 0);
        });

        it("should reject an expired JWT", async function () {

            await holdSeat(seatA);

            const expiredToken = tokenFor(customer, -60);

            const response = await request(app)
                .post("/api/bookings")
                .set("Authorization", `Bearer ${expiredToken}`)
                .send(bookingPayload());

            assert.equal(response.status, 401);
            assert.equal(await Booking.countDocuments({}), 0);
        });

        it("should reject a JWT signed with another secret", async function () {

            await holdSeat(seatA);

            const forgedToken = jwt.sign(
                {},
                "incorrect-test-secret",
                {
                    subject: String(customer._id),
                    algorithm: "HS256",
                    expiresIn: "1h"
                }
            );

            const response = await request(app)
                .post("/api/bookings")
                .set("Authorization", `Bearer ${forgedToken}`)
                .send(bookingPayload());

            assert.equal(response.status, 401);
            assert.equal(await Booking.countDocuments({}), 0);
        });

        it("should reject an inactive user account", async function () {

            await holdSeat(seatA, inactiveUser);

            const response = await request(app)
                .post("/api/bookings")
                .set("Authorization", authorization(inactiveUser))
                .send(bookingPayload());

            assert.equal(response.status, 401);
            assert.equal(await Booking.countDocuments({}), 0);
        });

        it("should reject a token belonging to a deleted user", async function () {

            const token = tokenFor(customer);

            await User.deleteOne({
                _id: customer._id
            });

            const response = await request(app)
                .post("/api/bookings")
                .set("Authorization", `Bearer ${token}`)
                .send(bookingPayload());

            assert.equal(response.status, 401);
            assert.equal(await Booking.countDocuments({}), 0);
        });

        it("should ignore forged user IDs and client supplied prices", async function () {

            await holdSeat(seatA);

            const response = await request(app)
                .post("/api/bookings")
                .set("Authorization", authorization(customer))
                .send({
                    ...bookingPayload(),
                    userId: String(anotherCustomer._id),
                    totalAmount: 1
                });

            assert.equal(
                response.status,
                201,
                JSON.stringify(response.body)
            );

            const booking = await Booking.findOne({
                showtimeId
            });

            assert.ok(booking);

            assert.equal(
                String(booking.userId),
                String(customer._id)
            );

            assert.equal(booking.totalAmount, 1500);
        });

        it("should reject booking another customer's held seat", async function () {

            await holdSeat(seatA, anotherCustomer);

            const response = await request(app)
                .post("/api/bookings")
                .set("Authorization", authorization(customer))
                .send(bookingPayload());

            assert.equal(response.status, 409);
            assert.equal(await Booking.countDocuments({}), 0);

            const reservation = await SeatReservation.findOne({
                showtimeId,
                seatId: seatA._id
            });

            assert.ok(reservation);

            assert.equal(
                String(reservation.userId),
                String(anotherCustomer._id)
            );

            assert.equal(reservation.status, "held");
            assert.equal(reservation.bookingId ?? null, null);
        });
    });

    describe("Booking Ownership and Role-Based Access", function () {

        it("should allow customers to retrieve their own booking", async function () {

            const booking = await createCustomerBooking();

            const response = await request(app)
                .get(`/api/bookings/${booking._id}`)
                .set("Authorization", authorization(customer));

            assert.equal(response.status, 200);
            assert.equal(response.body.success, true);

            assert.equal(
                String(response.body.data._id),
                String(booking._id)
            );
        });

        it("should prevent customers from viewing another user's booking", async function () {

            const booking = await createCustomerBooking();

            const response = await request(app)
                .get(`/api/bookings/${booking._id}`)
                .set(
                    "Authorization",
                    authorization(anotherCustomer)
                );

            assert.equal(response.status, 403);
            assert.equal(response.body.success, false);
        });

        it("should allow admins to retrieve another user's booking", async function () {

            const booking = await createCustomerBooking();

            const response = await request(app)
                .get(`/api/bookings/${booking._id}`)
                .set("Authorization", authorization(admin));

            assert.equal(response.status, 200);

            assert.equal(
                String(response.body.data._id),
                String(booking._id)
            );
        });

        it("should return only the authenticated customer's booking history", async function () {

            const ownBooking =
                await createCustomerBooking(customer, [seatA]);

            await createCustomerBooking(
                anotherCustomer,
                [seatB]
            );

            const response = await request(app)
                .get("/api/bookings/my")
                .set("Authorization", authorization(customer));

            assert.equal(response.status, 200);
            assert.ok(Array.isArray(response.body.data));
            assert.equal(response.body.data.length, 1);

            assert.equal(
                String(response.body.data[0]._id),
                String(ownBooking._id)
            );
        });

        it("should return empty history for customers without bookings", async function () {

            await createCustomerBooking();

            const response = await request(app)
                .get("/api/bookings/my")
                .set(
                    "Authorization",
                    authorization(anotherCustomer)
                );

            assert.equal(response.status, 200);
            assert.deepEqual(response.body.data, []);
        });

        it("should reject unauthenticated booking history requests", async function () {

            const response = await request(app)
                .get("/api/bookings/my");

            assert.equal(response.status, 401);
        });

        it("should prevent customers from accessing the admin booking list", async function () {

            await createCustomerBooking();

            const response = await request(app)
                .get("/api/bookings")
                .set("Authorization", authorization(customer));

            assert.equal(response.status, 403);
        });

        it("should allow admins to retrieve all customer bookings", async function () {

            await createCustomerBooking(customer, [seatA]);

            await createCustomerBooking(
                anotherCustomer,
                [seatB]
            );

            const response = await request(app)
                .get("/api/bookings")
                .set("Authorization", authorization(admin));

            assert.equal(response.status, 200);
            assert.ok(Array.isArray(response.body.data));
            assert.equal(response.body.data.length, 2);
        });

        it("should reject forged admin role claims in customer tokens", async function () {

            const token = jwt.sign(
                { role: "admin" },
                testSecret,
                {
                    subject: String(customer._id),
                    algorithm: "HS256",
                    expiresIn: "1h"
                }
            );

            const response = await request(app)
                .get("/api/bookings")
                .set("Authorization", `Bearer ${token}`);

            assert.equal(response.status, 403);
        });

        it("should prevent customers from confirming their own bookings", async function () {

            const booking = await createCustomerBooking();

            const response = await request(app)
                .put(`/api/bookings/${booking._id}`)
                .set("Authorization", authorization(customer))
                .send({
                    bookingStatus: "confirmed",
                    paymentStatus: "paid"
                });

            assert.equal(response.status, 403);

            const unchangedBooking =
                await Booking.findById(booking._id);

            assert.equal(
                unchangedBooking.bookingStatus,
                "pending"
            );

            assert.equal(
                unchangedBooking.paymentStatus,
                "pending"
            );
        });

        it("should prevent customers from cancelling another user's booking", async function () {

            const booking = await createCustomerBooking();

            const response = await request(app)
                .patch(`/api/bookings/${booking._id}/cancel`)
                .set(
                    "Authorization",
                    authorization(anotherCustomer)
                );

            assert.equal(response.status, 403);

            const unchangedBooking =
                await Booking.findById(booking._id);

            assert.equal(
                unchangedBooking.bookingStatus,
                "pending"
            );

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id,
                    status: "held"
                }),
                1
            );
        });

        it("should prevent customers from deleting bookings", async function () {

            const booking = await createCustomerBooking();

            const response = await request(app)
                .delete(`/api/bookings/${booking._id}`)
                .set("Authorization", authorization(customer));

            assert.equal(response.status, 403);

            const unchangedBooking =
                await Booking.findById(booking._id);

            assert.ok(unchangedBooking);
            assert.equal(unchangedBooking.deletedAt, null);
        });
    });

    describe("Authenticated Booking Lifecycle", function () {

        it("should allow admins to confirm pending bookings", async function () {

            const booking = await createCustomerBooking(
                customer,
                [seatA, seatB]
            );

            const response = await request(app)
                .put(`/api/bookings/${booking._id}`)
                .set("Authorization", authorization(admin))
                .send({
                    bookingStatus: "confirmed",
                    paymentStatus: "paid"
                });

            assert.equal(
                response.status,
                200,
                JSON.stringify(response.body)
            );

            const updated = await Booking.findById(
                booking._id
            );

            assert.equal(updated.bookingStatus, "confirmed");
            assert.equal(updated.paymentStatus, "paid");
            assert.equal(updated.expiresAt, null);

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id,
                    status: "booked"
                }),
                2
            );
        });

        it("should allow customers to cancel their own pending bookings", async function () {

            const booking = await createCustomerBooking();

            const response = await request(app)
                .patch(`/api/bookings/${booking._id}/cancel`)
                .set("Authorization", authorization(customer));

            assert.equal(response.status, 200);

            const updated = await Booking.findById(
                booking._id
            );

            assert.equal(updated.bookingStatus, "cancelled");
            assert.equal(updated.paymentStatus, "pending");
            assert.equal(updated.expiresAt, null);

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id
                }),
                0
            );
        });

        it("should cancel confirmed bookings and record simulated refunds", async function () {

            const booking = await createCustomerBooking();

            const confirmation = await request(app)
                .put(`/api/bookings/${booking._id}`)
                .set("Authorization", authorization(admin))
                .send({
                    bookingStatus: "confirmed",
                    paymentStatus: "paid"
                });

            assert.equal(confirmation.status, 200);

            const cancellation = await request(app)
                .patch(`/api/bookings/${booking._id}/cancel`)
                .set("Authorization", authorization(customer));

            assert.equal(cancellation.status, 200);

            const updated = await Booking.findById(
                booking._id
            );

            assert.equal(updated.bookingStatus, "cancelled");
            assert.equal(updated.paymentStatus, "refunded");
            assert.equal(updated.totalAmount, 1500);

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id
                }),
                0
            );
        });

        it("should allow admins to cancel another user's booking", async function () {

            const booking = await createCustomerBooking();

            const response = await request(app)
                .patch(`/api/bookings/${booking._id}/cancel`)
                .set("Authorization", authorization(admin));

            assert.equal(response.status, 200);

            const updated = await Booking.findById(
                booking._id
            );

            assert.equal(updated.bookingStatus, "cancelled");

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id
                }),
                0
            );
        });

        it("should reject confirmation of expired bookings", async function () {

            const booking = await createCustomerBooking();

            await Booking.updateOne(
                { _id: booking._id },
                {
                    $set: {
                        expiresAt: new Date(Date.now() - 1000)
                    }
                }
            );

            const response = await request(app)
                .put(`/api/bookings/${booking._id}`)
                .set("Authorization", authorization(admin))
                .send({
                    bookingStatus: "confirmed",
                    paymentStatus: "paid"
                });

            assert.equal(response.status, 409);

            const unchanged = await Booking.findById(
                booking._id
            );

            assert.equal(unchanged.bookingStatus, "pending");
            assert.equal(unchanged.paymentStatus, "pending");

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id,
                    status: "held"
                }),
                1
            );
        });

        it("should allow admins to soft delete cancelled bookings", async function () {

            const booking = await createCustomerBooking();

            const cancellation = await request(app)
                .patch(`/api/bookings/${booking._id}/cancel`)
                .set("Authorization", authorization(customer));

            assert.equal(cancellation.status, 200);

            const response = await request(app)
                .delete(`/api/bookings/${booking._id}`)
                .set("Authorization", authorization(admin));

            assert.equal(response.status, 200);

            const preserved = await Booking.findById(
                booking._id
            );

            assert.ok(preserved);
            assert.ok(preserved.deletedAt instanceof Date);

            assert.equal(
                preserved.bookingReference,
                booking.bookingReference
            );

            assert.equal(preserved.totalAmount, 1500);
            assert.equal(preserved.bookingStatus, "cancelled");

            const list = await request(app)
                .get("/api/bookings")
                .set("Authorization", authorization(admin));

            assert.equal(list.status, 200);

            assert.equal(
                list.body.data.some(
                    item => String(item._id) === String(booking._id)
                ),
                false
            );
        });

        it("should reject admin deletion of pending bookings", async function () {

            const booking = await createCustomerBooking();

            const response = await request(app)
                .delete(`/api/bookings/${booking._id}`)
                .set("Authorization", authorization(admin));

            assert.equal(response.status, 409);

            const unchanged = await Booking.findById(
                booking._id
            );

            assert.ok(unchanged);
            assert.equal(unchanged.deletedAt, null);
            assert.equal(unchanged.bookingStatus, "pending");
        });
    });

    describe("Authenticated Booking Payments", function () {

        let originalPaymentSetting;

        beforeEach(function () {
            originalPaymentSetting =
                process.env.ENABLE_SIMULATED_PAYMENTS;

            process.env.ENABLE_SIMULATED_PAYMENTS = "true";
        });

        afterEach(function () {
            if (originalPaymentSetting === undefined) {
                delete process.env.ENABLE_SIMULATED_PAYMENTS;
            } else {
                process.env.ENABLE_SIMULATED_PAYMENTS =
                    originalPaymentSetting;
            }
        });

        function payBooking(booking, owner = customer, body = {}) {
            return request(app)
                .post(`/api/bookings/${booking._id}/payment`)
                .set("Authorization", authorization(owner))
                .send(body);
        }

        async function assertPending(booking) {
            const stored = await Booking.findById(booking._id);

            assert.equal(stored.bookingStatus, "pending");
            assert.equal(stored.paymentStatus, "pending");

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id,
                    status: "booked"
                }),
                0
            );
        }

        it("should confirm payment and book all reserved seats", async function () {

            const booking = await createCustomerBooking(
                customer,
                [seatA, seatB]
            );

            const response = await payBooking(booking);

            assert.equal(
                response.status,
                200,
                JSON.stringify(response.body)
            );

            assert.equal(response.body.success, true);
            assert.equal(response.body.data.totalAmount, 3000);

            const stored = await Booking.findById(booking._id);

            assert.equal(stored.bookingStatus, "confirmed");
            assert.equal(stored.paymentStatus, "paid");
            assert.equal(stored.expiresAt, null);

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id,
                    userId: customer._id,
                    status: "booked",
                    expiresAt: null
                }),
                2
            );
        });

        it("should reject payment without JWT authentication", async function () {

            const booking = await createCustomerBooking();

            const response = await request(app)
                .post(`/api/bookings/${booking._id}/payment`)
                .send({});

            assert.equal(response.status, 401);

            await assertPending(booking);
        });

        it("should reject invalid JWT authentication", async function () {

            const booking = await createCustomerBooking();

            const response = await request(app)
                .post(`/api/bookings/${booking._id}/payment`)
                .set("Authorization", "Bearer invalid-token")
                .send({});

            assert.equal(response.status, 401);

            await assertPending(booking);
        });

        it("should reject expired JWT authentication", async function () {

            const booking = await createCustomerBooking();

            const response = await request(app)
                .post(`/api/bookings/${booking._id}/payment`)
                .set(
                    "Authorization",
                    `Bearer ${tokenFor(customer, "-1h")}`
                )
                .send({});

            assert.equal(response.status, 401);

            await assertPending(booking);
        });

        it("should reject payments when simulation is disabled", async function () {

            const booking = await createCustomerBooking();

            process.env.ENABLE_SIMULATED_PAYMENTS = "false";

            const response = await payBooking(booking);

            assert.equal(response.status, 403);

            await assertPending(booking);
        });

        it("should disable simulated payments by default", async function () {

            const booking = await createCustomerBooking();

            delete process.env.ENABLE_SIMULATED_PAYMENTS;

            const response = await payBooking(booking);

            assert.equal(response.status, 403);

            await assertPending(booking);
        });

        it("should reject payment by another customer", async function () {

            const booking = await createCustomerBooking();

            const response = await payBooking(
                booking,
                anotherCustomer
            );

            assert.equal(response.status, 403);

            await assertPending(booking);
        });

        it("should reject payment by a non-owner admin", async function () {

            const booking = await createCustomerBooking();

            const response = await payBooking(booking, admin);

            assert.equal(response.status, 403);

            await assertPending(booking);
        });

        it("should ignore client-controlled payment amounts", async function () {

            const booking = await createCustomerBooking();

            const response = await payBooking(
                booking,
                customer,
                {
                    totalAmount: 1,
                    userId: String(anotherCustomer._id),
                    bookingStatus: "cancelled",
                    paymentStatus: "refunded"
                }
            );

            assert.equal(response.status, 200);

            const stored = await Booking.findById(booking._id);

            assert.equal(stored.totalAmount, 1500);
            assert.equal(stored.bookingStatus, "confirmed");
            assert.equal(stored.paymentStatus, "paid");

            assert.equal(
                String(stored.userId),
                String(customer._id)
            );
        });

        it("should reject expired booking payments", async function () {

            const booking = await createCustomerBooking();

            await Booking.updateOne(
                { _id: booking._id },
                {
                    $set: {
                        expiresAt: new Date(Date.now() - 1000)
                    }
                }
            );

            const response = await payBooking(booking);

            assert.equal(response.status, 409);

            await assertPending(booking);
        });

        it("should reject payment for cancelled bookings", async function () {

            const booking = await createCustomerBooking();

            const cancellation = await request(app)
                .patch(`/api/bookings/${booking._id}/cancel`)
                .set("Authorization", authorization(customer));

            assert.equal(cancellation.status, 200);

            const response = await payBooking(booking);

            assert.equal(response.status, 409);

            const stored = await Booking.findById(booking._id);

            assert.equal(stored.bookingStatus, "cancelled");

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id
                }),
                0
            );
        });

        it("should reject repeated payments", async function () {

            const booking = await createCustomerBooking();

            const first = await payBooking(booking);
            const second = await payBooking(booking);

            assert.equal(first.status, 200);
            assert.equal(second.status, 409);

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id,
                    status: "booked"
                }),
                1
            );
        });

        it("should prevent concurrent duplicate payments", async function () {

            const booking = await createCustomerBooking(
                customer,
                [seatA, seatB]
            );

            const responses = await Promise.all([
                payBooking(booking),
                payBooking(booking)
            ]);

            const statuses = responses
                .map(response => response.status)
                .sort((a, b) => a - b);

            assert.deepEqual(statuses, [200, 409]);

            const stored = await Booking.findById(booking._id);

            assert.equal(stored.bookingStatus, "confirmed");
            assert.equal(stored.paymentStatus, "paid");

            assert.equal(
                await Booking.countDocuments({ showtimeId }),
                1
            );

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id,
                    status: "booked"
                }),
                2
            );
        });

        it("should roll back payment when reservations are incomplete", async function () {

            const booking = await createCustomerBooking(
                customer,
                [seatA, seatB]
            );

            await SeatReservation.deleteOne({
                bookingId: booking._id,
                seatId: seatB._id
            });

            const response = await payBooking(booking);

            assert.equal(response.status, 409);

            await assertPending(booking);

            const remaining = await SeatReservation.findOne({
                bookingId: booking._id,
                seatId: seatA._id
            });

            assert.ok(remaining);
            assert.equal(remaining.status, "held");
        });

        it("should prevent duplicate customer and admin confirmations", async function () {

            const booking = await createCustomerBooking();

            const responses = await Promise.all([
                payBooking(booking),

                request(app)
                    .put(`/api/bookings/${booking._id}`)
                    .set("Authorization", authorization(admin))
                    .send({
                        bookingStatus: "confirmed",
                        paymentStatus: "paid"
                    })
            ]);

            const statuses = responses
                .map(response => response.status)
                .sort((a, b) => a - b);

            assert.deepEqual(statuses, [200, 409]);

            const stored = await Booking.findById(booking._id);

            assert.equal(stored.bookingStatus, "confirmed");
            assert.equal(stored.paymentStatus, "paid");

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id,
                    status: "booked"
                }),
                1
            );
        });
    });

    describe("Concurrent Booking API Requests", function () {

        it("should prevent concurrent duplicate booking requests", async function () {

            await holdSeat(seatA);

            const responses = await Promise.all([
                request(app)
                    .post("/api/bookings")
                    .set("Authorization", authorization(customer))
                    .send(bookingPayload()),

                request(app)
                    .post("/api/bookings")
                    .set("Authorization", authorization(customer))
                    .send(bookingPayload())
            ]);

            const statuses = responses
                .map(response => response.status)
                .sort((a, b) => a - b);

            assert.deepEqual(statuses, [201, 409]);

            assert.equal(
                await Booking.countDocuments({ showtimeId }),
                1
            );

            const booking = await Booking.findOne({
                showtimeId
            });

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id,
                    status: "held"
                }),
                1
            );
        });

        it("should allow concurrent bookings for different seats", async function () {

            await holdSeat(seatA, customer);
            await holdSeat(seatB, anotherCustomer);

            const responses = await Promise.all([
                request(app)
                    .post("/api/bookings")
                    .set("Authorization", authorization(customer))
                    .send(bookingPayload([seatA])),

                request(app)
                    .post("/api/bookings")
                    .set(
                        "Authorization",
                        authorization(anotherCustomer)
                    )
                    .send(bookingPayload([seatB]))
            ]);

            assert.deepEqual(
                responses.map(response => response.status),
                [201, 201]
            );

            assert.equal(
                await Booking.countDocuments({ showtimeId }),
                2
            );

            assert.equal(
                await SeatReservation.countDocuments({
                    showtimeId,
                    status: "held",
                    bookingId: { $ne: null }
                }),
                2
            );
        });

        it("should prevent concurrent duplicate confirmations", async function () {

            const booking = await createCustomerBooking();

            const payload = {
                bookingStatus: "confirmed",
                paymentStatus: "paid"
            };

            const responses = await Promise.all([
                request(app)
                    .put(`/api/bookings/${booking._id}`)
                    .set("Authorization", authorization(admin))
                    .send(payload),

                request(app)
                    .put(`/api/bookings/${booking._id}`)
                    .set("Authorization", authorization(admin))
                    .send(payload)
            ]);

            const statuses = responses
                .map(response => response.status)
                .sort((a, b) => a - b);

            assert.deepEqual(statuses, [200, 409]);

            const updated = await Booking.findById(
                booking._id
            );

            assert.equal(updated.bookingStatus, "confirmed");
            assert.equal(updated.paymentStatus, "paid");

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id,
                    status: "booked"
                }),
                1
            );
        });

        it("should roll back bookings when one selected seat belongs to another customer", async function () {

            await holdSeat(seatA, customer);
            await holdSeat(seatB, anotherCustomer);

            const response = await request(app)
                .post("/api/bookings")
                .set("Authorization", authorization(customer))
                .send(bookingPayload([seatA, seatB]));

            assert.equal(response.status, 409);

            assert.equal(
                await Booking.countDocuments({ showtimeId }),
                0
            );

            const reservations = await SeatReservation.find({
                showtimeId
            });

            assert.equal(reservations.length, 2);

            for (const reservation of reservations) {
                assert.equal(reservation.status, "held");
                assert.equal(reservation.bookingId ?? null, null);
            }

            const firstSeat = reservations.find(
                item => String(item.seatId) === String(seatA._id)
            );

            const secondSeat = reservations.find(
                item => String(item.seatId) === String(seatB._id)
            );

            assert.equal(
                String(firstSeat.userId),
                String(customer._id)
            );

            assert.equal(
                String(secondSeat.userId),
                String(anotherCustomer._id)
            );
        });
    });
});