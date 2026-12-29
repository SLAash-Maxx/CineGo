const request = require("supertest");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const app = require("../../app");
const Cinema = require("../../models/Cinema");
const User = require("../../models/User");

describe("Cinema API Tests", function () {
    let expect;
    let originalFind;
    let originalFindById;
    let originalCreate;
    let originalFindByIdAndUpdate;
    let originalUserFindById;
    let originalJwtSecret;
    let adminToken;
    const adminId = new mongoose.Types.ObjectId().toString();

    before(async function () {
        ({ expect } = await import("chai"));
        originalFind = Cinema.find;
        originalFindById = Cinema.findById;
        originalCreate = Cinema.create;
        originalFindByIdAndUpdate = Cinema.findByIdAndUpdate;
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
        Cinema.find = originalFind;
        Cinema.findById = originalFindById;
        Cinema.create = originalCreate;
        Cinema.findByIdAndUpdate = originalFindByIdAndUpdate;
        User.findById = originalUserFindById;
    });

    after(function () {
        if (originalJwtSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalJwtSecret;
        }
    });

    describe("GET /api/cinemas", function () {
        it("should return HTTP 200 with a list of cinemas", async function () {
            const sampleCinemas = [
                {
                    _id: new mongoose.Types.ObjectId().toString(),
                    name: "CineGo Colombo",
                    location: "Colombo",
                    address: "137 Sir James Pieris Mawatha, Colombo 02",
                    contactNumber: "+94 11 234 5678",
                    status: "active"
                }
            ];

            let capturedFilter = null;
            Cinema.find = (filter) => {
                capturedFilter = filter;
                return {
                    sort: async () => sampleCinemas
                };
            };

            const response = await request(app).get("/api/cinemas");

            expect(response.status).to.equal(200);
            expect(response.body.success).to.equal(true);
            expect(response.body.data).to.be.an("array").with.lengthOf(1);
            expect(response.body.data[0].name).to.equal("CineGo Colombo");
            expect(capturedFilter).to.deep.equal({});
        });

        it("should apply valid status, location, and search filters", async function () {
            let capturedFilter = null;
            Cinema.find = (filter) => {
                capturedFilter = filter;
                return {
                    sort: async () => []
                };
            };

            const response = await request(app)
                .get("/api/cinemas")
                .query({ status: "active", location: "Kandy", search: "City" });

            expect(response.status).to.equal(200);
            expect(response.body.success).to.equal(true);
            expect(capturedFilter.status).to.equal("active");
            expect(capturedFilter.location).to.be.instanceOf(RegExp);
            expect(capturedFilter.$or).to.be.an("array").with.lengthOf(3);
        });

        it("should return HTTP 400 for an invalid status filter", async function () {
            const response = await request(app)
                .get("/api/cinemas")
                .query({ status: "closed" });

            expect(response.status).to.equal(400);
            expect(response.body.success).to.equal(false);
            expect(response.body.errors).to.be.an("array").with.lengthOf(1);
            expect(response.body.errors[0].field).to.equal("status");
        });
    });

    describe("GET /api/cinemas/:id", function () {
        it("should return HTTP 400 for an invalid ObjectId", async function () {
            const response = await request(app).get("/api/cinemas/not-a-valid-id");

            expect(response.status).to.equal(400);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Invalid cinema ID");
        });

        it("should return HTTP 404 when the cinema does not exist", async function () {
            const missingId = new mongoose.Types.ObjectId().toString();
            Cinema.findById = async () => null;

            const response = await request(app).get(`/api/cinemas/${missingId}`);

            expect(response.status).to.equal(404);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Cinema not found");
        });

        it("should return HTTP 200 with the cinema when found", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();
            const mockCinema = {
                _id: cinemaId,
                name: "CineGo Galle",
                location: "Galle",
                address: "12 Wakwella Road, Galle",
                contactNumber: "091-2234567",
                status: "active"
            };
            Cinema.findById = async (id) => (id === cinemaId ? mockCinema : null);

            const response = await request(app).get(`/api/cinemas/${cinemaId}`);

            expect(response.status).to.equal(200);
            expect(response.body.success).to.equal(true);
            expect(response.body.data._id).to.equal(cinemaId);
            expect(response.body.data.name).to.equal("CineGo Galle");
        });
    });

    describe("POST /api/cinemas", function () {
        it("should create a cinema with allowlisted fields and return HTTP 201", async function () {
            let createdPayload = null;
            Cinema.create = async (payload) => {
                createdPayload = payload;
                return {
                    _id: new mongoose.Types.ObjectId().toString(),
                    status: "active",
                    ...payload
                };
            };

            const response = await request(app)
                .post("/api/cinemas")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    name: "CineGo Negombo",
                    location: "Negombo",
                    address: "88 Lewis Place, Negombo",
                    contactNumber: "+94 31 223 4567",
                    isAdmin: true,
                    unexpectedField: "ignored"
                });

            expect(response.status).to.equal(201);
            expect(response.body.success).to.equal(true);
            expect(response.body.data.name).to.equal("CineGo Negombo");
            expect(createdPayload).to.not.have.property("isAdmin");
            expect(createdPayload).to.not.have.property("unexpectedField");
        });

        it("should return HTTP 400 with field errors when required fields are missing or invalid", async function () {
            const response = await request(app)
                .post("/api/cinemas")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    name: "A",
                    contactNumber: "bad-phone"
                });

            expect(response.status).to.equal(400);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Validation failed");
            expect(response.body.errors).to.be.an("array").and.not.be.empty;
        });

        it("should return HTTP 500 without leaking raw internal error messages", async function () {
            Cinema.create = async () => {
                throw new Error("Sensitive MongoDB connection string failure");
            };

            const response = await request(app)
                .post("/api/cinemas")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    name: "CineGo Matara",
                    location: "Matara",
                    address: "20 Anagarika Dharmapala Mw, Matara",
                    contactNumber: "041-2223344"
                });

            expect(response.status).to.equal(500);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Failed to create cinema");
            expect(JSON.stringify(response.body)).to.not.include("Sensitive");
        });
    });

    describe("PUT /api/cinemas/:id", function () {
        it("should return HTTP 400 for an invalid ObjectId", async function () {
            const response = await request(app)
                .put("/api/cinemas/invalid-id")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ name: "CineGo Updated" });

            expect(response.status).to.equal(400);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Invalid cinema ID");
        });

        it("should return HTTP 400 when no allowlisted fields are provided", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();
            const response = await request(app)
                .put(`/api/cinemas/${cinemaId}`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ role: "admin", unexpected: true });

            expect(response.status).to.equal(400);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("No valid fields provided for update");
        });

        it("should return HTTP 400 when updated field values fail validation", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();
            const response = await request(app)
                .put(`/api/cinemas/${cinemaId}`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ contactNumber: "invalid", status: "closed" });

            expect(response.status).to.equal(400);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Validation failed");
            expect(response.body.errors).to.be.an("array").with.lengthOf(2);
        });

        it("should return HTTP 404 when the cinema does not exist", async function () {
            const missingId = new mongoose.Types.ObjectId().toString();
            Cinema.findByIdAndUpdate = async () => null;

            const response = await request(app)
                .put(`/api/cinemas/${missingId}`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ name: "CineGo Updated" });

            expect(response.status).to.equal(404);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Cinema not found");
        });

        it("should update allowlisted fields and return HTTP 200", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();
            let capturedUpdate = null;

            Cinema.findByIdAndUpdate = async (id, update) => {
                capturedUpdate = update;
                return {
                    _id: id,
                    name: update.$set.name,
                    location: "Colombo",
                    address: "137 Sir James Pieris Mawatha, Colombo 02",
                    contactNumber: "+94 11 234 5678",
                    status: "active"
                };
            };

            const response = await request(app)
                .put(`/api/cinemas/${cinemaId}`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    name: "CineGo Colombo Flagship",
                    isAdmin: true
                });

            expect(response.status).to.equal(200);
            expect(response.body.success).to.equal(true);
            expect(response.body.data.name).to.equal("CineGo Colombo Flagship");
            expect(capturedUpdate.$set).to.deep.equal({
                name: "CineGo Colombo Flagship"
            });
        });

        it("should return HTTP 500 without leaking raw internal error messages", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();
            Cinema.findByIdAndUpdate = async () => {
                throw new Error("Sensitive update failure");
            };

            const response = await request(app)
                .put(`/api/cinemas/${cinemaId}`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ location: "Gampaha" });

            expect(response.status).to.equal(500);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Failed to update cinema");
            expect(JSON.stringify(response.body)).to.not.include("Sensitive");
        });
    });

    describe("DELETE /api/cinemas/:id", function () {
        it("should return HTTP 400 for an invalid ObjectId", async function () {
            const response = await request(app)
                .delete("/api/cinemas/invalid-id")
                .set("Authorization", `Bearer ${adminToken}`);

            expect(response.status).to.equal(400);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Invalid cinema ID");
        });

        it("should return HTTP 404 when the cinema does not exist", async function () {
            const missingId = new mongoose.Types.ObjectId().toString();
            Cinema.findById = async () => null;

            const response = await request(app)
                .delete(`/api/cinemas/${missingId}`)
                .set("Authorization", `Bearer ${adminToken}`);

            expect(response.status).to.equal(404);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Cinema not found");
        });

        it("should safely deactivate an active cinema instead of hard deleting", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();
            let capturedUpdate = null;

            Cinema.findById = async () => ({
                _id: cinemaId,
                name: "CineGo Colombo",
                status: "active"
            });
            Cinema.findByIdAndUpdate = async (id, update) => {
                capturedUpdate = update;
                return {
                    _id: id,
                    name: "CineGo Colombo",
                    status: "inactive"
                };
            };

            const response = await request(app)
                .delete(`/api/cinemas/${cinemaId}`)
                .set("Authorization", `Bearer ${adminToken}`);

            expect(response.status).to.equal(200);
            expect(response.body.success).to.equal(true);
            expect(response.body.message).to.equal("Cinema deactivated successfully");
            expect(response.body.data.status).to.equal("inactive");
            expect(capturedUpdate.$set).to.deep.equal({ status: "inactive" });
        });

        it("should return HTTP 200 idempotently when the cinema is already inactive", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();
            let updateCalled = false;

            Cinema.findById = async () => ({
                _id: cinemaId,
                name: "CineGo Colombo",
                status: "inactive"
            });
            Cinema.findByIdAndUpdate = async () => {
                updateCalled = true;
                return null;
            };

            const response = await request(app)
                .delete(`/api/cinemas/${cinemaId}`)
                .set("Authorization", `Bearer ${adminToken}`);

            expect(response.status).to.equal(200);
            expect(response.body.success).to.equal(true);
            expect(response.body.message).to.equal("Cinema is already inactive");
            expect(updateCalled).to.equal(false);
        });

        it("should return HTTP 500 without leaking raw internal error messages", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();
            Cinema.findById = async () => {
                throw new Error("Sensitive deactivate failure");
            };

            const response = await request(app)
                .delete(`/api/cinemas/${cinemaId}`)
                .set("Authorization", `Bearer ${adminToken}`);

            expect(response.status).to.equal(500);
            expect(response.body.success).to.equal(false);
            expect(response.body.message).to.equal("Failed to deactivate cinema");
            expect(JSON.stringify(response.body)).to.not.include("Sensitive");
        });
    });
});
