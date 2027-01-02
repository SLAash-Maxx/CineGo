const request = require("supertest");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const app = require("../../app");
const Cinema = require("../../models/Cinema");
const Hall = require("../../models/Hall");
const Seat = require("../../models/Seat");
const User = require("../../models/User");

describe("Cinema & Hall End-to-End Smoke Test", function () {
    let expect;
    let cinemaStore;
    let hallStore;
    const originals = {};
    let originalJwtSecret;
    let adminToken;
    const adminId = new mongoose.Types.ObjectId().toString();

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
        originals.seatAggregate = Seat.aggregate;
        originals.userFindById = User.findById;
        originalJwtSecret = process.env.JWT_SECRET;
        process.env.JWT_SECRET = process.env.JWT_SECRET || "cinego-smoke-secret";

        adminToken = jwt.sign(
            { sub: adminId, role: "admin" },
            process.env.JWT_SECRET,
            { algorithm: "HS256", expiresIn: "1h" }
        );
    });

    beforeEach(function () {
        cinemaStore = new Map();
        hallStore = new Map();

        User.findById = async (id) =>
            String(id) === adminId
                ? { id: adminId, _id: adminId, role: "admin", status: "active" }
                : null;

        Cinema.find = (filter = {}) => ({
            sort: async () =>
                Array.from(cinemaStore.values()).filter((doc) =>
                    !filter.status || doc.status === filter.status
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
                status: doc.status
            };
            cinemaStore.set(record._id, record);
            return record;
        };
        Cinema.findByIdAndUpdate = async (id, update) => {
            const existing = cinemaStore.get(String(id));
            if (!existing) return null;
            const next = { ...existing, ...(update.$set || {}) };
            cinemaStore.set(String(id), next);
            return next;
        };

        Hall.find = (filter = {}) => ({
            sort: async () =>
                Array.from(hallStore.values()).filter((doc) => {
                    if (filter.cinemaId && String(doc.cinemaId) !== String(filter.cinemaId)) {
                        return false;
                    }
                    if (filter.status && doc.status !== filter.status) {
                        return false;
                    }
                    return true;
                })
        });
        Hall.findById = async (id) => hallStore.get(String(id)) || null;
        Hall.create = async (payload) => {
            const doc = new Hall(payload);
            await doc.validate();
            const record = {
                _id: doc._id.toString(),
                cinemaId: doc.cinemaId.toString(),
                name: doc.name,
                screenType: doc.screenType,
                status: doc.status
            };
            hallStore.set(record._id, record);
            return record;
        };
        Hall.findByIdAndUpdate = async (id, update) => {
            const existing = hallStore.get(String(id));
            if (!existing) return null;
            const next = { ...existing, ...(update.$set || {}) };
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
        Seat.aggregate = originals.seatAggregate;
        User.findById = originals.userFindById;
    });

    after(function () {
        if (originalJwtSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalJwtSecret;
        }
    });

    it("completes the full health -> auth -> cinema -> hall -> derived capacity -> safe deactivation smoke path", async function () {
        const healthRes = await request(app).get("/api/health");
        expect(healthRes.status).to.equal(200);
        expect(healthRes.body.success).to.equal(true);

        const unauthRes = await request(app).post("/api/cinemas").send({ name: "Blocked" });
        expect(unauthRes.status).to.equal(401);

        const authHeader = { Authorization: `Bearer ${adminToken}` };

        const createCinemaRes = await request(app)
            .post("/api/cinemas")
            .set(authHeader)
            .send({
                name: "CineGo Smoke Branch",
                location: "Colombo",
                address: "100 Galle Face Terrace, Colombo 03",
                contactNumber: "+94 11 555 0199"
            });
        expect(createCinemaRes.status).to.equal(201);
        const cinemaId = createCinemaRes.body.data._id;

        const listCinemasRes = await request(app)
            .get("/api/cinemas")
            .query({ status: "active" });
        expect(listCinemasRes.status).to.equal(200);
        expect(listCinemasRes.body.data).to.have.lengthOf(1);

        const createHallRes = await request(app)
            .post("/api/halls")
            .set(authHeader)
            .send({
                cinemaId,
                name: "IMAX Hall 1",
                screenType: "IMAX"
            });
        expect(createHallRes.status).to.equal(201);
        const hallId = createHallRes.body.data._id;

        Seat.aggregate = async () => [
            { _id: new mongoose.Types.ObjectId(hallId), count: 96 }
        ];

        const branchHallsRes = await request(app).get(`/api/halls/cinema/${cinemaId}`);
        expect(branchHallsRes.status).to.equal(200);
        expect(branchHallsRes.body.data).to.have.lengthOf(1);
        expect(branchHallsRes.body.data[0].capacity).to.equal(96);

        const updateHallRes = await request(app)
            .put(`/api/halls/${hallId}`)
            .set(authHeader)
            .send({ screenType: "Dolby Atmos" });
        expect(updateHallRes.status).to.equal(200);
        expect(updateHallRes.body.data.screenType).to.equal("Dolby Atmos");

        const deactivateHallRes = await request(app)
            .delete(`/api/halls/${hallId}`)
            .set(authHeader);
        expect(deactivateHallRes.status).to.equal(200);
        expect(deactivateHallRes.body.data.status).to.equal("inactive");

        const deactivateCinemaRes = await request(app)
            .delete(`/api/cinemas/${cinemaId}`)
            .set(authHeader);
        expect(deactivateCinemaRes.status).to.equal(200);
        expect(deactivateCinemaRes.body.data.status).to.equal("inactive");

        const preservedCinema = await request(app).get(`/api/cinemas/${cinemaId}`);
        expect(preservedCinema.status).to.equal(200);
        expect(preservedCinema.body.data.status).to.equal("inactive");
    });
});
