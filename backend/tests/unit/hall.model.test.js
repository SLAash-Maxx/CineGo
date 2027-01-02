const mongoose = require("mongoose");
const Hall = require("../../models/Hall");

describe("Hall Model Unit Tests", function () {
    let expect;

    before(async function () {
        ({ expect } = await import("chai"));
    });

    const buildValidHall = (overrides = {}) =>
        new Hall({
            cinemaId: new mongoose.Types.ObjectId(),
            name: "Hall 1",
            screenType: "IMAX",
            ...overrides
        });

    const getValidationError = async (doc) => {
        try {
            await doc.validate();
            return null;
        } catch (error) {
            return error;
        }
    };

    it("should validate a valid hall and default status to active", async function () {
        const hall = buildValidHall();
        const error = await getValidationError(hall);

        expect(error).to.equal(null);
        expect(hall.status).to.equal("active");
    });

    it("should trim whitespace from name and screenType", async function () {
        const hall = buildValidHall({
            name: "  Gold Class 1  ",
            screenType: "  Dolby Atmos  "
        });
        const error = await getValidationError(hall);

        expect(error).to.equal(null);
        expect(hall.name).to.equal("Gold Class 1");
        expect(hall.screenType).to.equal("Dolby Atmos");
    });

    it("should configure cinemaId as an ObjectId referencing Cinema", function () {
        const cinemaIdPath = Hall.schema.path("cinemaId");

        expect(cinemaIdPath).to.not.equal(undefined);
        expect(cinemaIdPath.instance).to.equal("ObjectId");
        expect(cinemaIdPath.options.ref).to.equal("Cinema");
    });

    it("should configure Mongoose timestamps and avoid a manual capacity field", function () {
        expect(Hall.schema.options.timestamps).to.equal(true);
        expect(Hall.schema.path("createdAt")).to.not.equal(undefined);
        expect(Hall.schema.path("updatedAt")).to.not.equal(undefined);
        expect(Hall.schema.path("capacity")).to.equal(undefined);
    });

    it("should define a unique compound index on cinemaId and name", function () {
        const indexes = Hall.schema.indexes();
        const hasUniqueIndex = indexes.some(
            ([fields, options]) =>
                fields.cinemaId === 1 &&
                fields.name === 1 &&
                options &&
                options.unique === true
        );

        expect(hasUniqueIndex).to.equal(true);
    });

    it("should require cinemaId, name, and screenType", async function () {
        const hall = new Hall({});
        const error = await getValidationError(hall);

        expect(error).to.not.equal(null);
        expect(error.errors.cinemaId).to.not.equal(undefined);
        expect(error.errors.name).to.not.equal(undefined);
        expect(error.errors.screenType).to.not.equal(undefined);
    });

    it("should reject an invalid ObjectId for cinemaId", async function () {
        const hall = buildValidHall({ cinemaId: "not-a-valid-object-id" });
        const error = await getValidationError(hall);

        expect(error).to.not.equal(null);
        expect(error.errors.cinemaId).to.not.equal(undefined);
    });

    it("should reject screenType shorter than minimum length and overly long name", async function () {
        const hall = buildValidHall({
            name: "H".repeat(81),
            screenType: "X"
        });
        const error = await getValidationError(hall);

        expect(error).to.not.equal(null);
        expect(error.errors.name).to.not.equal(undefined);
        expect(error.errors.screenType).to.not.equal(undefined);
    });

    it("should accept active and inactive status values and reject invalid statuses", async function () {
        const inactiveHall = buildValidHall({ status: "inactive" });
        expect(await getValidationError(inactiveHall)).to.equal(null);

        const invalidHall = buildValidHall({ status: "maintenance" });
        const error = await getValidationError(invalidHall);

        expect(error).to.not.equal(null);
        expect(error.errors.status).to.not.equal(undefined);
    });

    it("should accept exact min and max length boundaries for name and screenType", async function () {
        const minBoundary = buildValidHall({
            name: "A",
            screenType: "2D"
        });
        expect(await getValidationError(minBoundary)).to.equal(null);

        const maxBoundary = buildValidHall({
            name: "H".repeat(80),
            screenType: "S".repeat(50)
        });
        expect(await getValidationError(maxBoundary)).to.equal(null);
    });

    it("should reject screenType exceeding maximum length of 50 characters", async function () {
        const overMax = buildValidHall({
            screenType: "S".repeat(51)
        });
        const error = await getValidationError(overMax);

        expect(error).to.not.equal(null);
        expect(error.errors.screenType).to.not.equal(undefined);
    });
});
