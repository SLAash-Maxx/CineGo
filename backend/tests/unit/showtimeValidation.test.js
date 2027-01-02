const {
    validateShowtimePayload,
    validateBulkShowtimePayload,
    parseSriLankaDateRange,
    findInternalOverlaps,
    hasOverlap,
    isObjectId
} = require("../../utils/showtimeValidation");

describe("Showtime validation", function () {
    let expect;

    before(async function () {
        ({ expect } = await import("chai"));
    });

    it("requires all create fields", function () {
        const errors = validateShowtimePayload({});
        expect(errors).to.have.length(5);
    });

    it("rejects an invalid ObjectId and non-positive price", function () {
        const errors = validateShowtimePayload({
            movieId: "bad-id",
            hallId: "bad-id",
            startTime: "2030-01-01T10:00:00Z",
            endTime: "2030-01-01T12:00:00Z",
            ticketPrice: 0
        });
        expect(errors.some((item) => item.includes("valid ID"))).to.equal(true);
        expect(errors.some((item) => item.includes("positive number"))).to.equal(true);
    });

    it("rejects an end time that is not after start time", function () {
        const errors = validateShowtimePayload({
            movieId: "507f1f77bcf86cd799439011",
            hallId: "507f1f77bcf86cd799439012",
            startTime: "2030-01-01T12:00:00Z",
            endTime: "2030-01-01T11:00:00Z",
            ticketPrice: 1000
        });
        expect(errors).to.include("endTime must be later than startTime.");
    });

    it("rejects unknown fields", function () {
        const errors = validateShowtimePayload({ extra: "not allowed" }, { partial: true });
        expect(errors).to.include("extra is not an editable showtime field.");
    });

    it("detects overlapping intervals but allows adjacent intervals", function () {
        const existing = [{
            startTime: "2030-01-01T10:00:00Z",
            endTime: "2030-01-01T12:00:00Z"
        }];
        expect(hasOverlap(existing, "2030-01-01T11:00:00Z", "2030-01-01T13:00:00Z")).to.equal(true);
        expect(hasOverlap(existing, "2030-01-01T12:00:00Z", "2030-01-01T14:00:00Z")).to.equal(false);
    });

    it("validates Sri Lankan calendar date ranges and rejects impossible dates", function () {
        const valid = parseSriLankaDateRange("2030-02-15");
        expect(valid.error).to.equal(undefined);
        expect(valid.end.getTime() - valid.start.getTime()).to.equal(24 * 60 * 60 * 1000);

        expect(parseSriLankaDateRange("2030-02-30").error).to.equal("Invalid calendar date.");
        expect(parseSriLankaDateRange("15-02-2030").error).to.equal("Invalid date filter.");
    });

    it("validates bulk showtime payloads", function () {
        const missingErrors = validateBulkShowtimePayload({});
        expect(missingErrors.length).to.be.greaterThan(0);

        const validErrors = validateBulkShowtimePayload({
            movieId: "507f1f77bcf86cd799439011",
            hallId: "507f1f77bcf86cd799439012",
            ticketPrice: 1500,
            startTimes: ["2030-01-10T05:00:00.000Z", "2030-01-10T09:00:00.000Z"]
        });
        expect(validErrors).to.have.length(0);

        const tooMany = Array.from({ length: 51 }, (_, i) =>
            new Date(Date.UTC(2030, 0, 1 + i, 10, 0, 0)).toISOString()
        );
        const capErrors = validateBulkShowtimePayload({
            movieId: "507f1f77bcf86cd799439011",
            hallId: "507f1f77bcf86cd799439012",
            ticketPrice: 1500,
            startTimes: tooMany
        });
        expect(capErrors.some((item) => item.includes("maximum of 50"))).to.equal(true);
    });

    it("detects internal overlaps inside a bulk schedule batch", function () {
        const overlapping = [
            { startTime: new Date("2030-01-10T10:00:00Z"), endTime: new Date("2030-01-10T12:00:00Z") },
            { startTime: new Date("2030-01-10T11:30:00Z"), endTime: new Date("2030-01-10T13:30:00Z") }
        ];
        expect(findInternalOverlaps(overlapping)).to.not.equal(null);

        const adjacent = [
            { startTime: new Date("2030-01-10T10:00:00Z"), endTime: new Date("2030-01-10T12:00:00Z") },
            { startTime: new Date("2030-01-10T12:00:00Z"), endTime: new Date("2030-01-10T14:00:00Z") }
        ];
        expect(findInternalOverlaps(adjacent)).to.equal(null);
    });

    it("rejects 12-character arbitrary strings as ObjectIds", function () {
        expect(isObjectId("507f1f77bcf86cd799439011")).to.equal(true);
        expect(isObjectId("abcdefghijkl")).to.equal(false);
        expect(isObjectId("not-an-id")).to.equal(false);
        expect(isObjectId(null)).to.equal(false);
    });

    it("rejects boolean and null ticketPrice values", function () {
        const boolErrors = validateShowtimePayload({ ticketPrice: true }, { partial: true });
        expect(boolErrors).to.include("ticketPrice must be a positive number.");

        const nullErrors = validateShowtimePayload({ ticketPrice: null }, { partial: true });
        expect(nullErrors).to.include("ticketPrice must be a positive number.");

        const bulkBoolErrors = validateBulkShowtimePayload({
            movieId: "507f1f77bcf86cd799439011",
            hallId: "507f1f77bcf86cd799439012",
            ticketPrice: true,
            startTimes: ["2030-01-10T05:00:00.000Z"]
        });
        expect(bulkBoolErrors).to.include("ticketPrice must be a positive number.");
    });
});
