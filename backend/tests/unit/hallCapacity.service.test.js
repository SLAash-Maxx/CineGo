const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../../app");
const Cinema = require("../../models/Cinema");
const Hall = require("../../models/Hall");
const Seat = require("../../models/Seat");
const {
    getSeatCapacityMap,
    attachDerivedCapacity
} = require("../../services/hallCapacityService");

describe("Seat-Derived Hall Capacity Tests", function () {
    let expect;
    let originalAggregate;
    let originalHallFind;
    let originalHallFindById;
    let originalCinemaFindById;

    before(async function () {
        ({ expect } = await import("chai"));
        originalAggregate = Seat.aggregate;
        originalHallFind = Hall.find;
        originalHallFindById = Hall.findById;
        originalCinemaFindById = Cinema.findById;
    });

    afterEach(function () {
        Seat.aggregate = originalAggregate;
        Hall.find = originalHallFind;
        Hall.findById = originalHallFindById;
        Cinema.findById = originalCinemaFindById;
    });

    describe("hallCapacityService", function () {
        it("should return an empty map for empty or invalid hallIds without calling aggregate", async function () {
            let called = false;
            Seat.aggregate = async () => {
                called = true;
                return [];
            };

            const emptyResult = await getSeatCapacityMap([]);
            const invalidResult = await getSeatCapacityMap(["not-an-id", null, ""]);

            expect(emptyResult.size).to.equal(0);
            expect(invalidResult.size).to.equal(0);
            expect(called).to.equal(false);
        });

        it("should aggregate active seats grouped by hallId and deduplicate IDs", async function () {
            const hallId1 = new mongoose.Types.ObjectId().toString();
            const hallId2 = new mongoose.Types.ObjectId().toString();
            let capturedPipeline = null;

            Seat.aggregate = async (pipeline) => {
                capturedPipeline = pipeline;
                return [
                    { _id: new mongoose.Types.ObjectId(hallId1), count: 64 },
                    { _id: new mongoose.Types.ObjectId(hallId2), count: 120 }
                ];
            };

            const map = await getSeatCapacityMap([hallId1, hallId1, hallId2]);

            expect(capturedPipeline).to.be.an("array").with.lengthOf(2);
            expect(capturedPipeline[0].$match.status).to.equal("active");
            expect(capturedPipeline[0].$match.hallId.$in).to.have.lengthOf(2);
            expect(map.get(hallId1)).to.equal(64);
            expect(map.get(hallId2)).to.equal(120);
        });

        it("should enrich hall arrays and single hall documents with derived capacity and default 0", async function () {
            const hallId1 = new mongoose.Types.ObjectId().toString();
            const hallId2 = new mongoose.Types.ObjectId().toString();

            Seat.aggregate = async () => [
                { _id: new mongoose.Types.ObjectId(hallId1), count: 48 }
            ];

            const enrichedList = await attachDerivedCapacity([
                {
                    _id: hallId1,
                    name: "Hall 1",
                    screenType: "IMAX",
                    toObject() {
                        return { _id: hallId1, name: "Hall 1", screenType: "IMAX" };
                    }
                },
                { _id: hallId2, name: "Hall 2", screenType: "2D" }
            ]);

            expect(enrichedList).to.have.lengthOf(2);
            expect(enrichedList[0].capacity).to.equal(48);
            expect(enrichedList[1].capacity).to.equal(0);

            const single = await attachDerivedCapacity({ _id: hallId1, name: "Hall 1" });
            expect(single.capacity).to.equal(48);

            expect(await attachDerivedCapacity(null)).to.equal(null);
        });
    });

    describe("Hall GET APIs with Seat-Derived Capacity", function () {
        it("should include derived active seat capacity on GET /api/halls, /cinema/:cinemaId, and /:id", async function () {
            const cinemaId = new mongoose.Types.ObjectId().toString();
            const hallId = new mongoose.Types.ObjectId().toString();
            const mockHall = {
                _id: hallId,
                cinemaId,
                name: "Hall 1",
                screenType: "IMAX",
                status: "active"
            };

            Cinema.findById = async () => ({ _id: cinemaId, name: "CineGo Colombo", status: "active" });
            Hall.find = () => ({ sort: async () => [mockHall] });
            Hall.findById = async () => mockHall;
            Seat.aggregate = async () => [
                { _id: new mongoose.Types.ObjectId(hallId), count: 85 }
            ];

            const listRes = await request(app).get("/api/halls");
            expect(listRes.status).to.equal(200);
            expect(listRes.body.data[0].capacity).to.equal(85);

            const byCinemaRes = await request(app).get(`/api/halls/cinema/${cinemaId}`);
            expect(byCinemaRes.status).to.equal(200);
            expect(byCinemaRes.body.data[0].capacity).to.equal(85);

            const detailRes = await request(app).get(`/api/halls/${hallId}`);
            expect(detailRes.status).to.equal(200);
            expect(detailRes.body.data.capacity).to.equal(85);
        });
    });
});
