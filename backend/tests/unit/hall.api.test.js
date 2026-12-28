const request = require("supertest");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const app = require("../../app");
const Cinema = require("../../models/Cinema");
const Hall = require("../../models/Hall");
const User = require("../../models/User");

describe("Hall API Tests", function () {
    let expect;
    let originalCinemaFindById;
    let originalHallFind;
    let originalHallFindById;
    let originalHallCreate;
    let originalHallFindByIdAndUpdate;
    let originalUserFindById;
    let originalJwtSecret;
    let adminToken;
    const adminId = new mongoose.Types.ObjectId().toString();

    before(async function () {
        ({ expect } = await import("chai"));
        originalCinemaFindById = Cinema.findById;
        originalHallFind = Hall.find;
        originalHallFindById = Hall.findById;
        originalHallCreate = Hall.create;
        originalHallFindByIdAndUpdate = Hall.findByIdAndUpdate;
        originalUserFindById = User.findById;
        originalJwtSecret = process.env.JWT_SECRET;
        process.env.JWT_SECRET = process.env.JWT_SECRET || "cinego-test-secret";
        adminToken = jwt.sign(
            { sub: adminId, role: "admin" },
            process.env.JWT_SECRET,
            { algorithm: "HS256", expiresIn: "1h" }
        );
    });

    beforeEach(function () {
        User.findById = async (id) =>
            String(id) === adminId
                ? { id: adminId, _id: adminId, role: "admin", status: "active" }
                : null;
    });

    afterEach(function () {
        Cinema.findById = originalCinemaFindById;
        Hall.find = originalHallFind;
        Hall.findById = originalHallFindById;
        Hall.create = originalHallCreate;
        Hall.findByIdAndUpdate = originalHallFindByIdAndUpdate;
        User.findById = originalUserFindById;
    });

    after(function () {
        if (originalJwtSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalJwtSecret;
        }
    });

    describe("GET /api/halls", function () {
        it("should return HTTP 200 with a list of halls", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();
            const sampleHalls = [
                {
                    _id: new mongoose.Types.ObjectId().toString(),
                    cinemaId,
                    name: "Hall 1",
                    screenType: "IMAX",
                    status: "active"
                }
            ];

            let capturedFilter = null;
            Hall.find = (filter) => {
                capturedFilter = filter;
                return { sort: async () => sampleHalls };
            };

            const response = await request(app).get("/api/halls");

            expect(response.status).to.equal(200);
            expect(response.body.success).to.equal(true);
            expect(response.body.data).to.be.an("array").with.lengthOf(1);
            expect(capturedFilter).to.deep.equal({});
        });

        it("should apply valid cinemaId, status, screenType, and search filters", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();
            let capturedFilter = null;

            Hall.find = (filter) => {
                capturedFilter = filter;
                return { sort: async () => [] };
            };

            const response = await request(app)
                .get("/api/halls")
                .query({ cinemaId, status: "active", screenType: "IMAX", search: "Hall" });

            expect(response.status).to.equal(200);
            expect(capturedFilter.cinemaId).to.equal(cinemaId);
            expect(capturedFilter.status).to.equal("active");
            expect(capturedFilter.screenType).to.be.instanceOf(RegExp);
            expect(capturedFilter.$or).to.be.an("array").with.lengthOf(2);
        });

        it("should return HTTP 400 for an invalid cinemaId query filter", async function () {
            const response = await request(app)
                .get("/api/halls")
                .query({ cinemaId: "invalid-cinema-id" });

            expect(response.status).to.equal(400);
            expect(response.body.success).to.equal(false);
        });
    });

    describe("GET /api/halls/cinema/:cinemaId", function () {
        it("should return HTTP 400 for an invalid cinemaId parameter", async function () {
            const response = await request(app).get("/api/halls/cinema/not-valid");

            expect(response.status).to.equal(400);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Invalid cinema ID");
        });

        it("should return HTTP 404 when the parent cinema does not exist", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();
            Cinema.findById = async () => null;

            const response = await request(app).get(`/api/halls/cinema/${cinemaId}`);

            expect(response.status).to.equal(404);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Cinema not found");
        });

        it("should return HTTP 200 with halls for an existing cinema", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();
            const mockHalls = [
                {
                    _id: new mongoose.Types.ObjectId().toString(),
                    cinemaId,
                    name: "Hall A",
                    screenType: "Dolby Atmos",
                    status: "active"
                }
            ];

            Cinema.findById = async () => ({ _id: cinemaId, name: "CineGo Colombo", status: "active" });
            Hall.find = (filter) => {
                expect(filter.cinemaId).to.equal(cinemaId);
                return { sort: async () => mockHalls };
            };

            const response = await request(app).get(`/api/halls/cinema/${cinemaId}`);

            expect(response.status).to.equal(200);
            expect(response.body.success).to.equal(true);
            expect(response.body.data).to.be.an("array").with.lengthOf(1);
            expect(response.body.data[0].name).to.equal("Hall A");
        });
    });

    describe("GET /api/halls/:id", function () {
        it("should return HTTP 400 for an invalid hall ID", async function () {
            const response = await request(app).get("/api/halls/not-a-valid-id");

            expect(response.status).to.equal(400);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Invalid hall ID");
        });

        it("should return HTTP 404 when the hall does not exist", async function () {
            const hallId = new mongoose.Types.ObjectId().toString();
            Hall.findById = async () => null;

            const response = await request(app).get(`/api/halls/${hallId}`);

            expect(response.status).to.equal(404);
            expect(response.body.success).to.equal(false);
        });

        it("should return HTTP 200 when the hall is found", async function () {
            const hallId = new mongoose.Types.ObjectId().toString();
            Hall.findById = async () => ({
                _id: hallId,
                cinemaId: new mongoose.Types.ObjectId().toString(),
                name: "Hall 2",
                screenType: "3D",
                status: "active"
            });

            const response = await request(app).get(`/api/halls/${hallId}`);

            expect(response.status).to.equal(200);
            expect(response.body.success).to.equal(true);
            expect(response.body.data._id).to.equal(hallId);
        });
    });

    describe("POST /api/halls", function () {
        it("should return HTTP 400 when cinemaId is missing or invalid", async function () {
            const response = await request(app)
                .post("/api/halls")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ cinemaId: "invalid", name: "Hall 1", screenType: "IMAX" });

            expect(response.status).to.equal(400);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Invalid cinema ID");
        });

        it("should return HTTP 404 when parent cinema does not exist", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();
            Cinema.findById = async () => null;

            const response = await request(app)
                .post("/api/halls")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ cinemaId, name: "Hall 1", screenType: "IMAX" });

            expect(response.status).to.equal(404);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Parent cinema not found");
        });

        it("should return HTTP 400 when parent cinema is inactive", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();
            Cinema.findById = async () => ({ _id: cinemaId, status: "inactive" });

            const response = await request(app)
                .post("/api/halls")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ cinemaId, name: "Hall 1", screenType: "IMAX" });

            expect(response.status).to.equal(400);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Parent cinema is inactive");
        });

        it("should create a hall with allowlisted fields (ignoring manual capacity) and return HTTP 201", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();
            let createdPayload = null;

            Cinema.findById = async () => ({ _id: cinemaId, status: "active" });
            Hall.create = async (payload) => {
                createdPayload = payload;
                return {
                    _id: new mongoose.Types.ObjectId().toString(),
                    status: "active",
                    ...payload
                };
            };

            const response = await request(app)
                .post("/api/halls")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    cinemaId,
                    name: "Hall 1",
                    screenType: "IMAX",
                    capacity: 200
                });

            expect(response.status).to.equal(201);
            expect(response.body.success).to.equal(true);
            expect(response.body.data.name).to.equal("Hall 1");
            expect(createdPayload).to.not.have.property("capacity");
        });

        it("should return HTTP 409 on duplicate hall name within the same cinema", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();

            Cinema.findById = async () => ({ _id: cinemaId, status: "active" });
            Hall.create = async () => {
                const duplicateError = new Error("Duplicate key");
                duplicateError.code = 11000;
                throw duplicateError;
            };

            const response = await request(app)
                .post("/api/halls")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ cinemaId, name: "Hall 1", screenType: "2D" });

            expect(response.status).to.equal(409);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.include("already exists");
        });
    });

    describe("PUT /api/halls/:id", function () {
        it("should return HTTP 400 for an invalid hall ID or empty update payload", async function () {
            const badIdRes = await request(app)
                .put("/api/halls/invalid-id")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ name: "Hall X" });
            expect(badIdRes.status).to.equal(400);

            const hallId = new mongoose.Types.ObjectId().toString();
            const emptyRes = await request(app)
                .put(`/api/halls/${hallId}`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ capacity: 150 });
            expect(emptyRes.status).to.equal(400);
            expect(emptyRes.body.message).to.equal("No valid fields provided for update");
        });

        it("should update allowlisted fields and return HTTP 200", async function () {
            const hallId = new mongoose.Types.ObjectId().toString();
            let capturedUpdate = null;

            Hall.findByIdAndUpdate = async (id, update) => {
                capturedUpdate = update;
                return {
                    _id: id,
                    name: update.$set.name,
                    screenType: update.$set.screenType,
                    status: "active"
                };
            };

            const response = await request(app)
                .put(`/api/halls/${hallId}`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ name: "VIP Hall 1", screenType: "Dolby Atmos", capacity: 99 });

            expect(response.status).to.equal(200);
            expect(response.body.success).to.equal(true);
            expect(capturedUpdate.$set).to.deep.equal({
                name: "VIP Hall 1",
                screenType: "Dolby Atmos"
            });
        });

        it("should return HTTP 409 when updating to a duplicate hall name within the cinema", async function () {
            const hallId = new mongoose.Types.ObjectId().toString();
            Hall.findByIdAndUpdate = async () => {
                const duplicateError = new Error("Duplicate key");
                duplicateError.code = 11000;
                throw duplicateError;
            };

            const response = await request(app)
                .put(`/api/halls/${hallId}`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ name: "Hall 1" });

            expect(response.status).to.equal(409);
            expect(response.body.success).to.equal(false);
        });
    });

    describe("DELETE /api/halls/:id", function () {
        it("should safely deactivate an active hall instead of hard deleting", async function () {
            const hallId = new mongoose.Types.ObjectId().toString();
            let capturedUpdate = null;

            Hall.findById = async () => ({
                _id: hallId,
                name: "Hall 1",
                status: "active"
            });
            Hall.findByIdAndUpdate = async (id, update) => {
                capturedUpdate = update;
                return {
                    _id: id,
                    name: "Hall 1",
                    status: "inactive"
                };
            };

            const response = await request(app)
                .delete(`/api/halls/${hallId}`)
                .set("Authorization", `Bearer ${adminToken}`);

            expect(response.status).to.equal(200);
            expect(response.body.success).to.equal(true);
            expect(response.body.message).to.equal("Hall deactivated successfully");
            expect(capturedUpdate.$set).to.deep.equal({ status: "inactive" });
        });

        it("should return HTTP 200 idempotently when the hall is already inactive", async function () {
            const hallId = new mongoose.Types.ObjectId().toString();
            let updateCalled = false;

            Hall.findById = async () => ({
                _id: hallId,
                name: "Hall 1",
                status: "inactive"
            });
            Hall.findByIdAndUpdate = async () => {
                updateCalled = true;
                return null;
            };

            const response = await request(app)
                .delete(`/api/halls/${hallId}`)
                .set("Authorization", `Bearer ${adminToken}`);

            expect(response.status).to.equal(200);
            expect(response.body.message).to.equal("Hall is already inactive");
            expect(updateCalled).to.equal(false);
        });

        it("should return HTTP 404 when the hall does not exist", async function () {
            const hallId = new mongoose.Types.ObjectId().toString();
            Hall.findById = async () => null;

            const response = await request(app)
                .delete(`/api/halls/${hallId}`)
                .set("Authorization", `Bearer ${adminToken}`);

            expect(response.status).to.equal(404);
            expect(response.body.success).to.equal(false);
        });
    });
});
