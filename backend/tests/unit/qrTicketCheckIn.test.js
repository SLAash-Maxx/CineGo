const express = require("express");
const request = require("supertest");
const mongoose = require("mongoose");

const Booking = require("../../models/Booking");
const {
    generateQrTicketToken,
    verifyQrTicketToken
} = require("../../utils/qrTicketToken");
const {
    createBookingService,
    BookingError
} = require("../../services/bookingService");
const {
    createBookingController
} = require("../../controllers/bookingController");
const {
    createBookingRoutes
} = require("../../routes/bookingRoutes");

describe("QR Ticket Token & Check-In Verification", function () {
    let expect;

    before(async function () {
        ({ expect } = await import("chai"));
    });

    describe("qrTicketToken utility", function () {
        const originalQrSecret = process.env.QR_TICKET_SECRET;

        afterEach(function () {
            if (originalQrSecret === undefined) {
                delete process.env.QR_TICKET_SECRET;
            } else {
                process.env.QR_TICKET_SECRET = originalQrSecret;
            }
        });

        it("should generate a signed token in CINEGO.<ref>.<24-hex> format", function () {
            const ref = "CG-12345678-ABCD";
            const token = generateQrTicketToken(ref);

            expect(token).to.be.a("string");
            expect(token).to.match(/^CINEGO\.CG-12345678-ABCD\.[a-f0-9]{24}$/);
        });

        it("should verify a valid signed QR token", function () {
            const ref = "CG-VALID-REF-001";
            const token = generateQrTicketToken(ref);
            const result = verifyQrTicketToken(token);

            expect(result).to.deep.equal({
                valid: true,
                bookingReference: ref
            });
        });

        it("should reject a token with a tampered signature", function () {
            const token = generateQrTicketToken("CG-TAMPER-SIG");
            const parts = token.split(".");
            const flippedChar = parts[2][0] === "a" ? "b" : "a";
            const tampered = `${parts[0]}.${parts[1]}.${flippedChar}${parts[2].slice(1)}`;

            const result = verifyQrTicketToken(tampered);

            expect(result.valid).to.equal(false);
            expect(result.bookingReference).to.equal(null);
            expect(result.error).to.be.a("string");
        });

        it("should reject a token with a tampered booking reference", function () {
            const token = generateQrTicketToken("CG-ORIGINAL-REF");
            const parts = token.split(".");
            const tampered = `${parts[0]}.CG-FORGED-REF.${parts[2]}`;

            const result = verifyQrTicketToken(tampered);

            expect(result.valid).to.equal(false);
            expect(result.bookingReference).to.equal(null);
        });

        it("should reject malformed or empty tokens", function () {
            const malformedInputs = [
                "",
                "   ",
                null,
                undefined,
                12345,
                "INVALID.CG-123.0123456789abcdef01234567",
                "CINEGO.CG-123",
                "CINEGO.CG-123.short",
                "CINEGO.CG-123.zzzzzzzzzzzzzzzzzzzzzzzz",
                "CINEGO..0123456789abcdef01234567"
            ];

            for (const input of malformedInputs) {
                const result = verifyQrTicketToken(input);
                expect(result.valid).to.equal(false);
                expect(result.bookingReference).to.equal(null);
            }
        });

        it("should reject invalid booking references during token generation", function () {
            expect(() => generateQrTicketToken("")).to.throw();
            expect(() => generateQrTicketToken("   ")).to.throw();
            expect(() => generateQrTicketToken(null)).to.throw();
        });

        it("should respect QR_TICKET_SECRET environment variable", function () {
            process.env.QR_TICKET_SECRET = "secret-alpha";
            const token = generateQrTicketToken("CG-SECRET-TEST");

            expect(verifyQrTicketToken(token).valid).to.equal(true);

            process.env.QR_TICKET_SECRET = "secret-beta";
            expect(verifyQrTicketToken(token).valid).to.equal(false);
        });
    });

    describe("Booking Model check-in fields", function () {
        const baseBooking = () => ({
            userId: new mongoose.Types.ObjectId(),
            showtimeId: new mongoose.Types.ObjectId(),
            seatIds: [new mongoose.Types.ObjectId()],
            totalAmount: 1800
        });

        it("should default checkInStatus to not_checked_in with null metadata", function () {
            const booking = new Booking(baseBooking());

            expect(booking.validateSync()).to.equal(undefined);
            expect(booking.checkInStatus).to.equal("not_checked_in");
            expect(booking.checkedInAt).to.equal(null);
            expect(booking.checkedInBy).to.equal(null);
        });

        it("should accept checked_in status and reject invalid checkInStatus", function () {
            const validCheckedIn = new Booking({
                ...baseBooking(),
                checkInStatus: "checked_in",
                checkedInAt: new Date(),
                checkedInBy: new mongoose.Types.ObjectId()
            });

            expect(validCheckedIn.validateSync()).to.equal(undefined);

            const invalidStatus = new Booking({
                ...baseBooking(),
                checkInStatus: "invalid_status"
            });

            expect(invalidStatus.validateSync().errors.checkInStatus).to.exist;
        });
    });

    describe("Booking Check-In Service", function () {
        const userId = new mongoose.Types.ObjectId().toString();
        const adminId = new mongoose.Types.ObjectId().toString();
        const bookingId = new mongoose.Types.ObjectId().toString();
        const bookingReference = "CG-CHECKIN-TEST-001";

        let bookingDoc;
        let checkInRecordCalls;
        let service;

        const createPopulatedBooking = (overrides = {}) => ({
            _id: bookingId,
            bookingReference,
            userId: {
                _id: userId,
                name: "Nimal Perera",
                email: "nimal@example.com"
            },
            showtimeId: {
                _id: new mongoose.Types.ObjectId().toString(),
                startTime: new Date("2026-12-31T14:30:00.000Z"),
                movieId: {
                    title: "Interstellar"
                },
                hallId: {
                    name: "Hall 1",
                    screenType: "IMAX",
                    cinemaId: {
                        name: "CineGo Colombo"
                    }
                }
            },
            seatIds: [
                { _id: new mongoose.Types.ObjectId().toString(), row: "A", seatNumber: 1 },
                { _id: new mongoose.Types.ObjectId().toString(), row: "A", seatNumber: 2 }
            ],
            totalAmount: 3600,
            bookingStatus: "confirmed",
            paymentStatus: "paid",
            checkInStatus: "not_checked_in",
            checkedInAt: null,
            checkedInBy: null,
            ...overrides
        });

        beforeEach(function () {
            bookingDoc = createPopulatedBooking();
            checkInRecordCalls = [];

            service = createBookingService({
                findBookingTicketById: async (id) =>
                    id === bookingId ? bookingDoc : null,
                findBookingByReference: async (ref) =>
                    ref === bookingReference ? bookingDoc : null,
                checkInBookingRecord: async (payload) => {
                    checkInRecordCalls.push(payload);

                    if (bookingDoc.checkInStatus === "checked_in") {
                        throw new BookingError(
                            "Ticket has already been checked in",
                            409
                        );
                    }

                    bookingDoc = {
                        ...bookingDoc,
                        checkInStatus: "checked_in",
                        checkedInAt: payload.checkedInAt,
                        checkedInBy: payload.adminUserId
                    };

                    return bookingDoc;
                }
            });
        });

        it("should include qrToken and check-in fields in getBookingTicket", async function () {
            const ticket = await service.getBookingTicket(
                { id: userId, role: "customer" },
                bookingId
            );

            expect(ticket.bookingId).to.equal(bookingId);
            expect(ticket.bookingReference).to.equal(bookingReference);
            expect(ticket.qrToken).to.equal(
                generateQrTicketToken(bookingReference)
            );
            expect(ticket.checkInStatus).to.equal("not_checked_in");
            expect(ticket.checkedInAt).to.equal(null);
            expect(ticket.checkedInBy).to.equal(null);
            expect(ticket.seats).to.deep.equal(["A1", "A2"]);
            expect(ticket.movieTitle).to.equal("Interstellar");
            expect(ticket.cinemaName).to.equal("CineGo Colombo");
            expect(ticket.hallName).to.equal("Hall 1");
        });

        it("should verify a valid confirmed and paid ticket by qrToken", async function () {
            const qrToken = generateQrTicketToken(bookingReference);
            const result = await service.verifyTicketForCheckIn({ qrToken });

            expect(result.valid).to.equal(true);
            expect(result.canCheckIn).to.equal(true);
            expect(result.reason).to.include("ready for check-in");
            expect(result.ticket).to.include({
                bookingId,
                bookingReference,
                bookingStatus: "confirmed",
                paymentStatus: "paid",
                checkInStatus: "not_checked_in",
                customerName: "Nimal Perera",
                customerEmail: "nimal@example.com",
                movieTitle: "Interstellar",
                cinemaName: "CineGo Colombo",
                hallName: "Hall 1",
                totalAmount: 3600
            });
            expect(result.ticket.seats).to.deep.equal(["A1", "A2"]);
        });

        it("should verify a valid ticket by bookingReference", async function () {
            const result = await service.verifyTicketForCheckIn({
                bookingReference
            });

            expect(result.valid).to.equal(true);
            expect(result.canCheckIn).to.equal(true);
        });

        it("should reject tampered qrToken during verification with 400", async function () {
            const tampered = `CINEGO.${bookingReference}.000000000000000000000000`;

            try {
                await service.verifyTicketForCheckIn({ qrToken: tampered });
                expect.fail("Expected BookingError 400");
            } catch (error) {
                expect(error).to.be.instanceOf(BookingError);
                expect(error.statusCode).to.equal(400);
            }
        });

        it("should report canCheckIn=false for already checked-in tickets", async function () {
            bookingDoc = createPopulatedBooking({
                checkInStatus: "checked_in",
                checkedInAt: new Date("2026-12-31T14:00:00.000Z"),
                checkedInBy: adminId
            });

            const result = await service.verifyTicketForCheckIn({
                bookingReference
            });

            expect(result.valid).to.equal(true);
            expect(result.canCheckIn).to.equal(false);
            expect(result.reason).to.include("already been checked in");
        });

        it("should report valid=false for cancelled or unpaid tickets", async function () {
            bookingDoc = createPopulatedBooking({
                bookingStatus: "cancelled",
                paymentStatus: "refunded"
            });

            const cancelledResult = await service.verifyTicketForCheckIn({
                bookingReference
            });

            expect(cancelledResult.valid).to.equal(false);
            expect(cancelledResult.canCheckIn).to.equal(false);

            bookingDoc = createPopulatedBooking({
                bookingStatus: "confirmed",
                paymentStatus: "pending"
            });

            const unpaidResult = await service.verifyTicketForCheckIn({
                bookingReference
            });

            expect(unpaidResult.valid).to.equal(false);
            expect(unpaidResult.canCheckIn).to.equal(false);
        });

        it("should atomically check in a valid ticket and prevent duplicate entry with 409", async function () {
            const qrToken = generateQrTicketToken(bookingReference);

            const firstResult = await service.checkInBookingTicket({
                qrToken,
                adminUserId: adminId
            });

            expect(checkInRecordCalls).to.have.lengthOf(1);
            expect(firstResult.ticket.checkInStatus).to.equal("checked_in");
            expect(firstResult.ticket.checkedInBy).to.equal(adminId);
            expect(firstResult.ticket.checkedInAt).to.be.instanceOf(Date);

            try {
                await service.checkInBookingTicket({
                    qrToken,
                    adminUserId: adminId
                });
                expect.fail("Expected BookingError 409 on duplicate check-in");
            } catch (error) {
                expect(error).to.be.instanceOf(BookingError);
                expect(error.statusCode).to.equal(409);
            }
        });

        it("should enforce atomic guard when repository detects concurrent check-in", async function () {
            const raceService = createBookingService({
                findBookingByReference: async () => bookingDoc,
                checkInBookingRecord: async () => null
            });

            try {
                await raceService.checkInBookingTicket({
                    bookingReference,
                    adminUserId: adminId
                });
                expect.fail("Expected BookingError 409 on atomic guard failure");
            } catch (error) {
                expect(error).to.be.instanceOf(BookingError);
                expect(error.statusCode).to.equal(409);
            }
        });

        it("should reject cancelled or unpaid bookings during check-in with 400", async function () {
            bookingDoc = createPopulatedBooking({
                bookingStatus: "cancelled",
                paymentStatus: "refunded"
            });

            try {
                await service.checkInBookingTicket({
                    bookingReference,
                    adminUserId: adminId
                });
                expect.fail("Expected BookingError 400 for cancelled booking");
            } catch (error) {
                expect(error).to.be.instanceOf(BookingError);
                expect(error.statusCode).to.equal(400);
            }

            bookingDoc = createPopulatedBooking({
                bookingStatus: "pending",
                paymentStatus: "pending"
            });

            try {
                await service.checkInBookingTicket({
                    bookingReference,
                    adminUserId: adminId
                });
                expect.fail("Expected BookingError 400 for unpaid booking");
            } catch (error) {
                expect(error).to.be.instanceOf(BookingError);
                expect(error.statusCode).to.equal(400);
            }
        });
    });

    describe("Check-In Controller & Routes", function () {
        const adminId = new mongoose.Types.ObjectId().toString();
        const customerId = new mongoose.Types.ObjectId().toString();
        const bookingId = new mongoose.Types.ObjectId().toString();
        const bookingReference = "CG-ROUTE-TEST-001";

        let app;
        let emittedEvents;
        let checkedIn;

        beforeEach(function () {
            emittedEvents = [];
            checkedIn = false;

            const bookingService = createBookingService({
                findBookingByReference: async (ref) => {
                    if (ref !== bookingReference) {
                        return null;
                    }

                    return {
                        _id: bookingId,
                        bookingReference,
                        userId: { _id: customerId, name: "Kasun", email: "kasun@example.com" },
                        showtimeId: {
                            startTime: new Date("2026-12-31T18:00:00.000Z"),
                            movieId: { title: "Dune" },
                            hallId: {
                                name: "Hall 2",
                                cinemaId: { name: "CineGo Kandy" }
                            }
                        },
                        seatIds: [{ row: "B", seatNumber: 4 }],
                        totalAmount: 2000,
                        bookingStatus: "confirmed",
                        paymentStatus: "paid",
                        checkInStatus: checkedIn ? "checked_in" : "not_checked_in",
                        checkedInAt: checkedIn ? new Date() : null,
                        checkedInBy: checkedIn ? adminId : null
                    };
                },
                checkInBookingRecord: async ({ adminUserId, checkedInAt }) => {
                    if (checkedIn) {
                        throw new BookingError("Ticket has already been checked in", 409);
                    }

                    checkedIn = true;

                    return {
                        _id: bookingId,
                        bookingReference,
                        userId: { _id: customerId, name: "Kasun", email: "kasun@example.com" },
                        showtimeId: {
                            startTime: new Date("2026-12-31T18:00:00.000Z"),
                            movieId: { title: "Dune" },
                            hallId: {
                                name: "Hall 2",
                                cinemaId: { name: "CineGo Kandy" }
                            }
                        },
                        seatIds: [{ row: "B", seatNumber: 4 }],
                        totalAmount: 2000,
                        bookingStatus: "confirmed",
                        paymentStatus: "paid",
                        checkInStatus: "checked_in",
                        checkedInAt,
                        checkedInBy: adminUserId
                    };
                }
            });

            const authenticate = (req, res, next) => {
                if (req.headers.authorization === "Bearer admin-token") {
                    req.user = { id: adminId, role: "admin" };
                    return next();
                }

                if (req.headers.authorization === "Bearer customer-token") {
                    req.user = { id: customerId, role: "customer" };
                    return next();
                }

                return res.status(401).json({
                    success: false,
                    message: "Authentication required"
                });
            };

            app = express();
            app.use(express.json());
            app.set("io", {
                emit(event, payload) {
                    emittedEvents.push({ event, payload });
                }
            });

            app.use(
                "/api/bookings",
                createBookingRoutes({
                    bookingService,
                    authenticate
                })
            );
        });

        it("should register ticket verify and check-in routes before /:id", function () {
            const router = createBookingRoutes({
                bookingService: {},
                authenticate: (req, res, next) => next()
            });

            const verifyIdx = router.stack.findIndex(
                (layer) =>
                    layer.route?.path === "/ticket/verify" &&
                    layer.route.methods.post
            );
            const checkInIdx = router.stack.findIndex(
                (layer) =>
                    layer.route?.path === "/ticket/check-in" &&
                    layer.route.methods.patch
            );
            const idIdx = router.stack.findIndex(
                (layer) => layer.route?.path === "/:id"
            );

            expect(verifyIdx).to.be.at.least(0);
            expect(checkInIdx).to.be.at.least(0);
            expect(idIdx).to.be.greaterThan(verifyIdx);
            expect(idIdx).to.be.greaterThan(checkInIdx);
        });

        it("should deny non-admin users with 403", async function () {
            const verifyRes = await request(app)
                .post("/api/bookings/ticket/verify")
                .set("Authorization", "Bearer customer-token")
                .send({ bookingReference });

            expect(verifyRes.status).to.equal(403);
            expect(verifyRes.body.success).to.equal(false);

            const checkInRes = await request(app)
                .patch("/api/bookings/ticket/check-in")
                .set("Authorization", "Bearer customer-token")
                .send({ bookingReference });

            expect(checkInRes.status).to.equal(403);
            expect(checkInRes.body.success).to.equal(false);
        });

        it("should allow admin to verify, check in, emit booking:checkedIn, and block duplicate entry", async function () {
            const qrToken = generateQrTicketToken(bookingReference);

            const verifyRes = await request(app)
                .post("/api/bookings/ticket/verify")
                .set("Authorization", "Bearer admin-token")
                .send({ qrToken });

            expect(verifyRes.status).to.equal(200);
            expect(verifyRes.body.success).to.equal(true);
            expect(verifyRes.body.data.valid).to.equal(true);
            expect(verifyRes.body.data.canCheckIn).to.equal(true);

            const checkInRes = await request(app)
                .patch("/api/bookings/ticket/check-in")
                .set("Authorization", "Bearer admin-token")
                .send({ qrToken });

            expect(checkInRes.status).to.equal(200);
            expect(checkInRes.body.success).to.equal(true);
            expect(checkInRes.body.data.ticket.checkInStatus).to.equal("checked_in");
            expect(emittedEvents).to.have.lengthOf(1);
            expect(emittedEvents[0].event).to.equal("booking:checkedIn");
            expect(emittedEvents[0].payload.bookingReference).to.equal(bookingReference);

            const duplicateRes = await request(app)
                .patch("/api/bookings/ticket/check-in")
                .set("Authorization", "Bearer admin-token")
                .send({ qrToken });

            expect(duplicateRes.status).to.equal(409);
            expect(duplicateRes.body.success).to.equal(false);
        });

        it("should keep 200 response if socket emission fails", async function () {
            const controller = createBookingController({
                checkInBookingTicket: async () => ({
                    ticket: {
                        bookingId,
                        bookingReference,
                        checkInStatus: "checked_in",
                        checkedInAt: new Date(),
                        checkedInBy: adminId
                    }
                })
            });

            const req = {
                user: { id: adminId, role: "admin" },
                body: { bookingReference },
                app: {
                    get: () => ({
                        emit() {
                            throw new Error("Socket down");
                        }
                    })
                }
            };

            const res = {
                statusCode: null,
                body: null,
                status(code) {
                    this.statusCode = code;
                    return this;
                },
                json(payload) {
                    this.body = payload;
                    return this;
                }
            };

            await controller.checkInBookingTicket(req, res);

            expect(res.statusCode).to.equal(200);
            expect(res.body.success).to.equal(true);
        });
    });
});
