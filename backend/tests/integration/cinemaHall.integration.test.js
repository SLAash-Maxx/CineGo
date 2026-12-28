const request = require("supertest");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const app = require("../../app");
const Cinema = require("../../models/Cinema");
const Hall = require("../../models/Hall");
const User = require("../../models/User");

describe("Cinema & Hall Integration Tests", function () {
    let expect;
    let cinemaStore;
    let hallStore;
    const originals = {};
    let originalJwtSecret;
    let adminToken;
    let customerToken;
    let inactiveAdminToken;
    const adminId = new mongoose.Types.ObjectId().toString();
    const customerId = new mongoose.Types.ObjectId().toString();
    const inactiveAdminId = new mongoose.Types.ObjectId().toString();

    const matchesFilter = (doc, filter = {}) => {
        for (const [key, expected] of Object.entries(filter)) {
            if (key === "$or" && Array.isArray(expected)) {
                const matchedOr = expected.some((clause) => matchesFilter(doc, clause));
                if (!matchedOr) return false;
                continue;
            }

            const actual = doc[key];
            if (expected instanceof RegExp) {
                if (typeof actual !== "string" || !expected.test(actual)) return false;
            } else if (String(actual) !== String(expected)) {
                return false;
            }
        }
        return true;
    };

    before(async function () {
        ({ expect } = await import("chai"));
        originals.cinemaFind = Cinema.find;
        originals.cinemaFindById = Cinema.findById;
        originals.cinemaCreate = Cinema.create;
        originals.cinemaFindByIdAndUpdate = Cinema.findByIdAndUpdate;
        originals.hallFind = Hall.find;
        originals.hallFindById = Hall.findById;
        originals.hallCreate = Hall.create;
        originals.hallFindByIdAndUpdate = Hall.findByIdAndUpdate;
        originals.userFindById = User.findById;
        originalJwtSecret = process.env.JWT_SECRET;
        process.env.JWT_SECRET = process.env.JWT_SECRET || "cinego-test-secret";

        adminToken = jwt.sign(
            { sub: adminId, role: "admin" },
            process.env.JWT_SECRET,
            { algorithm: "HS256", expiresIn: "1h" }
        );
        customerToken = jwt.sign(
            { sub: customerId, role: "customer" },
            process.env.JWT_SECRET,
            { algorithm: "HS256", expiresIn: "1h" }
        );
        inactiveAdminToken = jwt.sign(
            { sub: inactiveAdminId, role: "admin" },
            process.env.JWT_SECRET,
            { algorithm: "HS256", expiresIn: "1h" }
        );
    });

    beforeEach(function () {
        cinemaStore = new Map();
        hallStore = new Map();

        const users = {
            [adminId]: { id: adminId, _id: adminId, role: "admin", status: "active" },
            [customerId]: { id: customerId, _id: customerId, role: "customer", status: "active" },
            [inactiveAdminId]: { id: inactiveAdminId, _id: inactiveAdminId, role: "admin", status: "inactive" }
        };
        User.findById = async (id) => users[String(id)] || null;

        Cinema.find = (filter = {}) => ({
            sort: async () =>
                Array.from(cinemaStore.values()).filter((doc) =>
                    matchesFilter(doc, filter)
                )
        });

        Cinema.findById = async (id) => cinemaStore.get(String(id)) || null;

        Cinema.create = async (payload) => {
            const doc = new Cinema(payload);
            await doc.validate();
            const record = {
                _id: doc._id.toString(),
                name: doc.name,
                location: doc.location,
                address: doc.address,
                contactNumber: doc.contactNumber,
                status: doc.status,
                createdAt: new Date(),
                updatedAt: new Date()
            };
            cinemaStore.set(record._id, record);
            return record;
        };

        Cinema.findByIdAndUpdate = async (id, update) => {
            const existing = cinemaStore.get(String(id));
            if (!existing) return null;
            const updated = {
                ...existing,
                ...(update.$set || {}),
                updatedAt: new Date()
            };
            cinemaStore.set(String(id), updated);
            return updated;
        };

        Hall.find = (filter = {}) => ({
            sort: async () =>
                Array.from(hallStore.values()).filter((doc) =>
                    matchesFilter(doc, filter)
                )
        });

        Hall.findById = async (id) => hallStore.get(String(id)) || null;

        Hall.create = async (payload) => {
            const doc = new Hall(payload);
            await doc.validate();

            const duplicate = Array.from(hallStore.values()).some(
                (existing) =>
                    String(existing.cinemaId) === String(doc.cinemaId) &&
                    existing.name === doc.name
            );
            if (duplicate) {
                const err = new Error("E11000 duplicate key error");
                err.code = 11000;
                throw err;
            }

            const record = {
                _id: doc._id.toString(),
                cinemaId: doc.cinemaId.toString(),
                name: doc.name,
                screenType: doc.screenType,
                status: doc.status,
                createdAt: new Date(),
                updatedAt: new Date()
            };
            hallStore.set(record._id, record);
            return record;
        };

        Hall.findByIdAndUpdate = async (id, update) => {
            const existing = hallStore.get(String(id));
            if (!existing) return null;

            const next = {
                ...existing,
                ...(update.$set || {}),
                updatedAt: new Date()
            };

            const duplicate = Array.from(hallStore.values()).some(
                (other) =>
                    other._id !== String(id) &&
                    String(other.cinemaId) === String(next.cinemaId) &&
                    other.name === next.name
            );
            if (duplicate) {
                const err = new Error("E11000 duplicate key error");
                err.code = 11000;
                throw err;
            }

            hallStore.set(String(id), next);
            return next;
        };
    });

    afterEach(function () {
        Cinema.find = originals.cinemaFind;
        Cinema.findById = originals.cinemaFindById;
        Cinema.create = originals.cinemaCreate;
        Cinema.findByIdAndUpdate = originals.cinemaFindByIdAndUpdate;
        Hall.find = originals.hallFind;
        Hall.findById = originals.hallFindById;
        Hall.create = originals.hallCreate;
        Hall.findByIdAndUpdate = originals.hallFindByIdAndUpdate;
        User.findById = originals.userFindById;
    });

    after(function () {
        if (originalJwtSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalJwtSecret;
        }
    });

    const authAdmin = () => ({ Authorization: `Bearer ${adminToken}` });

    const createActiveCinema = async (overrides = {}) => {
        const res = await request(app)
            .post("/api/cinemas")
            .set(authAdmin())
            .send({
                name: "CineGo Colombo Central",
                location: "Colombo",
                address: "120 Lotus Tower Avenue, Colombo 02",
                contactNumber: "+94 11 555 0101",
                ...overrides
            });
        expect(res.status).to.equal(201);
        return res.body.data;
    };

    describe("Parent Cinema Reference Integrity", function () {
        it("should reject hall creation for invalid, missing, and inactive parent cinemas", async function () {
            const invalidRes = await request(app)
                .post("/api/halls")
                .set(authAdmin())
                .send({ cinemaId: "bad-id", name: "Hall 1", screenType: "IMAX" });
            expect(invalidRes.status).to.equal(400);

            const missingId = new mongoose.Types.ObjectId().toString();
            const missingRes = await request(app)
                .post("/api/halls")
                .set(authAdmin())
                .send({ cinemaId: missingId, name: "Hall 1", screenType: "IMAX" });
            expect(missingRes.status).to.equal(404);

            const inactiveCinema = await createActiveCinema({
                name: "CineGo Closed Branch",
                status: "inactive"
            });
            const inactiveRes = await request(app)
                .post("/api/halls")
                .set(authAdmin())
                .send({
                    cinemaId: inactiveCinema._id,
                    name: "Hall 1",
                    screenType: "2D"
                });
            expect(inactiveRes.status).to.equal(400);
            expect(inactiveRes.body.message).to.equal("Parent cinema is inactive");
        });

        it("should reject reassigning a hall to a missing or inactive cinema", async function () {
            const activeCinema = await createActiveCinema();
            const inactiveCinema = await createActiveCinema({
                name: "CineGo Kandy Inactive",
                location: "Kandy",
                status: "inactive"
            });

            const hallRes = await request(app)
                .post("/api/halls")
                .set(authAdmin())
                .send({
                    cinemaId: activeCinema._id,
                    name: "Hall 1",
                    screenType: "3D"
                });
            expect(hallRes.status).to.equal(201);
            const hallId = hallRes.body.data._id;

            const missingCinemaId = new mongoose.Types.ObjectId().toString();
            const missingReassign = await request(app)
                .put(`/api/halls/${hallId}`)
                .set(authAdmin())
                .send({ cinemaId: missingCinemaId });
            expect(missingReassign.status).to.equal(404);

            const inactiveReassign = await request(app)
                .put(`/api/halls/${hallId}`)
                .set(authAdmin())
                .send({ cinemaId: inactiveCinema._id });
            expect(inactiveReassign.status).to.equal(400);
        });
    });

    describe("Screen Types & Lookup Filtering", function () {
        it("should create halls across standard screen types and filter case-insensitively", async function () {
            const cinema = await createActiveCinema();
            const screenTypes = ["2D", "3D", "IMAX", "Dolby Atmos", "VIP"];

            for (let i = 0; i < screenTypes.length; i += 1) {
                const res = await request(app)
                    .post("/api/halls")
                    .set(authAdmin())
                    .send({
                        cinemaId: cinema._id,
                        name: `Hall ${i + 1}`,
                        screenType: `  ${screenTypes[i]}  `
                    });
                expect(res.status).to.equal(201);
                expect(res.body.data.screenType).to.equal(screenTypes[i]);
            }

            const imaxRes = await request(app)
                .get("/api/halls")
                .query({ cinemaId: cinema._id, screenType: "imax" });
            expect(imaxRes.status).to.equal(200);
            expect(imaxRes.body.data).to.have.lengthOf(1);
            expect(imaxRes.body.data[0].screenType).to.equal("IMAX");

            const branchRes = await request(app).get(`/api/halls/cinema/${cinema._id}`);
            expect(branchRes.status).to.equal(200);
            expect(branchRes.body.data).to.have.lengthOf(5);
        });

        it("should reject invalid screen types that are too short or too long", async function () {
            const cinema = await createActiveCinema();

            const shortRes = await request(app)
                .post("/api/halls")
                .set(authAdmin())
                .send({ cinemaId: cinema._id, name: "Hall 1", screenType: "X" });
            expect(shortRes.status).to.equal(400);

            const longRes = await request(app)
                .post("/api/halls")
                .set(authAdmin())
                .send({
                    cinemaId: cinema._id,
                    name: "Hall 2",
                    screenType: "S".repeat(51)
                });
            expect(longRes.status).to.equal(400);
        });
    });

    describe("Hall Name Uniqueness per Cinema Branch", function () {
        it("should return 409 for duplicate hall names in the same cinema but allow same name in another cinema", async function () {
            const colombo = await createActiveCinema({ name: "CineGo Colombo" });
            const kandy = await createActiveCinema({
                name: "CineGo Kandy",
                location: "Kandy",
                address: "42 Peradeniya Road, Kandy"
            });

            const first = await request(app)
                .post("/api/halls")
                .set(authAdmin())
                .send({ cinemaId: colombo._id, name: "Hall 1", screenType: "IMAX" });
            expect(first.status).to.equal(201);

            const duplicateSameCinema = await request(app)
                .post("/api/halls")
                .set(authAdmin())
                .send({ cinemaId: colombo._id, name: "Hall 1", screenType: "2D" });
            expect(duplicateSameCinema.status).to.equal(409);

            const sameNameOtherCinema = await request(app)
                .post("/api/halls")
                .set(authAdmin())
                .send({ cinemaId: kandy._id, name: "Hall 1", screenType: "3D" });
            expect(sameNameOtherCinema.status).to.equal(201);

            const secondColombo = await request(app)
                .post("/api/halls")
                .set(authAdmin())
                .send({ cinemaId: colombo._id, name: "Hall 2", screenType: "VIP" });
            expect(secondColombo.status).to.equal(201);

            const renameCollision = await request(app)
                .put(`/api/halls/${secondColombo.body.data._id}`)
                .set(authAdmin())
                .send({ name: "Hall 1" });
            expect(renameCollision.status).to.equal(409);
        });
    });

    describe("Safe Deactivation & Dependent Record Preservation", function () {
        it("should preserve cinema and hall records on deactivation and block new halls on inactive cinemas", async function () {
            const cinema = await createActiveCinema();
            const hallRes = await request(app)
                .post("/api/halls")
                .set(authAdmin())
                .send({
                    cinemaId: cinema._id,
                    name: "Hall 1",
                    screenType: "Dolby Atmos"
                });
            const hall = hallRes.body.data;

            const deactivateHallRes = await request(app)
                .delete(`/api/halls/${hall._id}`)
                .set(authAdmin());
            expect(deactivateHallRes.status).to.equal(200);
            expect(deactivateHallRes.body.data.status).to.equal("inactive");

            // Record still exists for historical Showtimes & Seats references
            const hallLookup = await request(app).get(`/api/halls/${hall._id}`);
            expect(hallLookup.status).to.equal(200);
            expect(hallLookup.body.data.status).to.equal("inactive");

            // Excluded from active-only queries
            const activeHallsRes = await request(app)
                .get(`/api/halls/cinema/${cinema._id}`)
                .query({ status: "active" });
            expect(activeHallsRes.status).to.equal(200);
            expect(activeHallsRes.body.data).to.have.lengthOf(0);

            // Deactivate parent cinema safely
            const deactivateCinemaRes = await request(app)
                .delete(`/api/cinemas/${cinema._id}`)
                .set(authAdmin());
            expect(deactivateCinemaRes.status).to.equal(200);
            expect(deactivateCinemaRes.body.data.status).to.equal("inactive");

            // Cinema record is preserved for historical references
            const cinemaLookup = await request(app).get(`/api/cinemas/${cinema._id}`);
            expect(cinemaLookup.status).to.equal(200);
            expect(cinemaLookup.body.data.status).to.equal("inactive");

            // New halls cannot be added to the deactivated cinema
            const blockedHallRes = await request(app)
                .post("/api/halls")
                .set(authAdmin())
                .send({
                    cinemaId: cinema._id,
                    name: "Hall 2",
                    screenType: "2D"
                });
            expect(blockedHallRes.status).to.equal(400);
            expect(blockedHallRes.body.message).to.equal("Parent cinema is inactive");
        });
    });

    describe("Admin Authorization & Access Control", function () {
        it("should allow public GET reads without an Authorization header", async function () {
            const cinema = await createActiveCinema();

            const cinemasRes = await request(app).get("/api/cinemas");
            expect(cinemasRes.status).to.equal(200);

            const hallsRes = await request(app).get("/api/halls");
            expect(hallsRes.status).to.equal(200);

            const branchHallsRes = await request(app).get(`/api/halls/cinema/${cinema._id}`);
            expect(branchHallsRes.status).to.equal(200);
        });

        it("should return 401 when Authorization token is missing, invalid, or belongs to an inactive user", async function () {
            const fakeId = new mongoose.Types.ObjectId().toString();

            const noTokenCinema = await request(app).post("/api/cinemas").send({ name: "Test" });
            expect(noTokenCinema.status).to.equal(401);

            const noTokenHall = await request(app).delete(`/api/halls/${fakeId}`);
            expect(noTokenHall.status).to.equal(401);

            const badToken = await request(app)
                .put(`/api/cinemas/${fakeId}`)
                .set("Authorization", "Bearer invalid.jwt.token")
                .send({ name: "Updated" });
            expect(badToken.status).to.equal(401);

            const inactiveUserRes = await request(app)
                .post("/api/cinemas")
                .set("Authorization", `Bearer ${inactiveAdminToken}`)
                .send({
                    name: "CineGo Inactive Admin Test",
                    location: "Colombo",
                    address: "10 Galle Road, Colombo 03",
                    contactNumber: "+94 11 555 0199"
                });
            expect(inactiveUserRes.status).to.equal(401);
        });

        it("should return 403 when an authenticated customer attempts admin cinema or hall writes", async function () {
            const cinema = await createActiveCinema();
            const hallRes = await request(app)
                .post("/api/halls")
                .set(authAdmin())
                .send({ cinemaId: cinema._id, name: "Hall 1", screenType: "IMAX" });
            const hallId = hallRes.body.data._id;

            const customerAuth = { Authorization: `Bearer ${customerToken}` };

            const postCinema = await request(app)
                .post("/api/cinemas")
                .set(customerAuth)
                .send({
                    name: "Unauthorized Cinema",
                    location: "Colombo",
                    address: "10 Test Street, Colombo",
                    contactNumber: "011-2345678"
                });
            expect(postCinema.status).to.equal(403);

            const putCinema = await request(app)
                .put(`/api/cinemas/${cinema._id}`)
                .set(customerAuth)
                .send({ name: "Tampered" });
            expect(putCinema.status).to.equal(403);

            const deleteCinema = await request(app)
                .delete(`/api/cinemas/${cinema._id}`)
                .set(customerAuth);
            expect(deleteCinema.status).to.equal(403);

            const postHall = await request(app)
                .post("/api/halls")
                .set(customerAuth)
                .send({ cinemaId: cinema._id, name: "Hall 2", screenType: "2D" });
            expect(postHall.status).to.equal(403);

            const putHall = await request(app)
                .put(`/api/halls/${hallId}`)
                .set(customerAuth)
                .send({ name: "Tampered Hall" });
            expect(putHall.status).to.equal(403);

            const deleteHall = await request(app)
                .delete(`/api/halls/${hallId}`)
                .set(customerAuth);
            expect(deleteHall.status).to.equal(403);
        });
    });
});
