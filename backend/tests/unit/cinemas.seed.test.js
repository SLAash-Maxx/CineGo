const mongoose = require("mongoose");
const Cinema = require("../../models/Cinema");
const Hall = require("../../models/Hall");
const {
    SAMPLE_CINEMAS,
    SAMPLE_HALLS
} = require("../../seeds/cinemasSeed");

describe("Cinema & Hall Seed Data Contract Tests", function () {
    let expect;

    before(async function () {
        ({ expect } = await import("chai"));
    });

    it("should provide valid unique ObjectIds for all sample cinemas and halls", function () {
        const cinemaIds = SAMPLE_CINEMAS.map((c) => c._id);
        const hallIds = SAMPLE_HALLS.map((h) => h._id);

        cinemaIds.forEach((id) => {
            expect(mongoose.Types.ObjectId.isValid(id)).to.equal(true);
        });
        hallIds.forEach((id) => {
            expect(mongoose.Types.ObjectId.isValid(id)).to.equal(true);
        });

        expect(new Set(cinemaIds).size).to.equal(cinemaIds.length);
        expect(new Set(hallIds).size).to.equal(hallIds.length);
    });

    it("should validate every sample cinema against the Cinema Mongoose schema", async function () {
        for (const cinemaData of SAMPLE_CINEMAS) {
            const cinemaDoc = new Cinema(cinemaData);
            await cinemaDoc.validate();
        }
    });

    it("should validate every sample hall against the Hall Mongoose schema without manual capacity", async function () {
        for (const hallData of SAMPLE_HALLS) {
            expect(hallData).to.not.have.property("capacity");
            const hallDoc = new Hall(hallData);
            await hallDoc.validate();
        }
    });

    it("should ensure every sample hall references an active sample cinema and has a unique name per cinema", function () {
        const activeCinemaIds = new Set(
            SAMPLE_CINEMAS
                .filter((c) => c.status === "active")
                .map((c) => c._id)
        );
        const seenHallKeys = new Set();

        for (const hall of SAMPLE_HALLS) {
            expect(activeCinemaIds.has(hall.cinemaId)).to.equal(true);
            const uniqueKey = `${hall.cinemaId}:${hall.name}`;
            expect(seenHallKeys.has(uniqueKey)).to.equal(false);
            seenHallKeys.add(uniqueKey);
        }
    });
});
