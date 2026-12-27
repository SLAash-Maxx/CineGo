const { validateShowtimePayload, hasOverlap } = require("../../utils/showtimeValidation");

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
});
