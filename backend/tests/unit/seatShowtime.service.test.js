const assert = require("node:assert/strict");
const { mock } = require("node:test");
const mongoose = require("mongoose");

const {
    getValidShowtime
} = require("../../services/seatShowtimeService");

describe("Seat Showtime Validation Service", () => {

    const showtimeId = new mongoose.Types.ObjectId().toString();

    let showtime;

    beforeEach(() => {
        showtime = {
            _id: new mongoose.Types.ObjectId(showtimeId),
            hallId: new mongoose.Types.ObjectId(),
            status: "scheduled",
            startTime: new Date(Date.now() + 3600000),
            endTime: new Date(Date.now() + 7200000)
        };

        mock.method(mongoose.connection, "collection", () => ({
            findOne: async () => showtime
        }));
    });

    afterEach(() => {
        mock.restoreAll();
    });

    it("should reject an invalid showtime ID", async () => {
        const result = await getValidShowtime("invalid-id");

        assert.equal(result.success, false);
        assert.equal(result.statusCode, 400);
    });

    it("should reject a missing showtime", async () => {
        showtime = null;

        const result = await getValidShowtime(showtimeId);

        assert.equal(result.success, false);
        assert.equal(result.statusCode, 404);
    });

    it("should reject a cancelled showtime", async () => {
        showtime.status = "cancelled";

        const result = await getValidShowtime(showtimeId);

        assert.equal(result.success, false);
        assert.equal(result.statusCode, 409);
    });

    it("should reject a completed showtime", async () => {
        showtime.status = "completed";

        const result = await getValidShowtime(showtimeId);

        assert.equal(result.success, false);
        assert.equal(result.statusCode, 409);
    });

    it("should reject an already started showtime", async () => {
        showtime.startTime = new Date(Date.now() - 3600000);

        const result = await getValidShowtime(showtimeId);

        assert.equal(result.success, false);
        assert.equal(result.statusCode, 409);
    });

    it("should reject an invalid hall reference", async () => {
        showtime.hallId = "invalid-hall";

        const result = await getValidShowtime(showtimeId);

        assert.equal(result.success, false);
        assert.equal(result.statusCode, 409);
    });

    it("should reject an invalid start time", async () => {
        showtime.startTime = null;

        const result = await getValidShowtime(showtimeId);

        assert.equal(result.success, false);
        assert.equal(result.statusCode, 409);
    });

    it("should accept a valid scheduled showtime", async () => {
        const result = await getValidShowtime(showtimeId);

        assert.equal(result.success, true);
        assert.equal(result.data.status, "scheduled");
        assert.equal(result.data.hallId, showtime.hallId);
    });

});