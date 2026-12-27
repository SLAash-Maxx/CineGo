const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../../app");
const Cinema = require("../../models/Cinema");
const Hall = require("../../models/Hall");

describe("Cinema & Hall Integration Tests", function () {
    let expect;
    let cinemaStore;
    let hallStore;
    const originals = {};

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
    });

    beforeEach(function () {
        cinemaStore = new Map();
        hallStore = new Map();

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
    });

    const createActiveCinema = async (overrides = {}) => {
        const res = await request(app)
            .post("/api/cinemas")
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
                .send({ cinemaId: "bad-id", name: "Hall 1", screenType: "IMAX" });
            expect(invalidRes.status).to.equal(400);

            const missingId = new mongoose.Types.ObjectId().toString();
            const missingRes = await request(app)
                .post("/api/halls")
                .send({ cinemaId: missingId, name: "Hall 1", screenType: "IMAX" });
            expect(missingRes.status).to.equal(404);

            const inactiveCinema = await createActiveCinema({
                name: "CineGo Closed Branch",
                status: "inactive"
            });
            const inactiveRes = await request(app)
                .post("/api/halls")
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
                .send({ cinemaId: missingCinemaId });
            expect(missingReassign.status).to.equal(404);

            const inactiveReassign = await request(app)
                .put(`/api/halls/${hallId}`)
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
                .send({ cinemaId: cinema._id, name: "Hall 1", screenType: "X" });
            expect(shortRes.status).to.equal(400);

            const longRes = await request(app)
                .post("/api/halls")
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
                .send({ cinemaId: colombo._id, name: "Hall 1", screenType: "IMAX" });
            expect(first.status).to.equal(201);

            const duplicateSameCinema = await request(app)
                .post("/api/halls")
                .send({ cinemaId: colombo._id, name: "Hall 1", screenType: "2D" });
            expect(duplicateSameCinema.status).to.equal(409);

            const sameNameOtherCinema = await request(app)
                .post("/api/halls")
                .send({ cinemaId: kandy._id, name: "Hall 1", screenType: "3D" });
            expect(sameNameOtherCinema.status).to.equal(201);

            const secondColombo = await request(app)
                .post("/api/halls")
                .send({ cinemaId: colombo._id, name: "Hall 2", screenType: "VIP" });
            expect(secondColombo.status).to.equal(201);

            const renameCollision = await request(app)
                .put(`/api/halls/${secondColombo.body.data._id}`)
                .send({ name: "Hall 1" });
            expect(renameCollision.status).to.equal(409);
        });
    });

    describe("Safe Deactivation & Dependent Record Preservation", function () {
        it("should preserve cinema and hall records on deactivation and block new halls on inactive cinemas", async function () {
            const cinema = await createActiveCinema();
            const hallRes = await request(app)
                .post("/api/halls")
                .send({
                    cinemaId: cinema._id,
                    name: "Hall 1",
                    screenType: "Dolby Atmos"
                });
            const hall = hallRes.body.data;

            const deactivateHallRes = await request(app).delete(`/api/halls/${hall._id}`);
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
            const deactivateCinemaRes = await request(app).delete(`/api/cinemas/${cinema._id}`);
            expect(deactivateCinemaRes.status).to.equal(200);
            expect(deactivateCinemaRes.body.data.status).to.equal("inactive");

            // Cinema record is preserved for historical references
            const cinemaLookup = await request(app).get(`/api/cinemas/${cinema._id}`);
            expect(cinemaLookup.status).to.equal(200);
            expect(cinemaLookup.body.data.status).to.equal("inactive");

            // New halls cannot be added to the deactivated cinema
            const blockedHallRes = await request(app)
                .post("/api/halls")
                .send({
                    cinemaId: cinema._id,
                    name: "Hall 2",
                    screenType: "2D"
                });
            expect(blockedHallRes.status).to.equal(400);
            expect(blockedHallRes.body.message).to.equal("Parent cinema is inactive");
        });
    });
});
