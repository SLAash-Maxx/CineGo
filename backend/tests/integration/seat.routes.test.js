const assert = require("node:assert/strict");
const express = require("express");
const request = require("supertest");
const seatRoutes = require("../../routes/seatRoutes");

const app = express();

app.use(express.json());
app.use("/api/seats", seatRoutes);

describe("CineGo Seat API", () => {

    it("should reject an invalid hall ID", async () => {
        const response = await request(app)
            .get("/api/seats/hall/invalid");

        assert.equal(response.status, 400);
        assert.equal(response.body.success, false);
        assert.equal(response.body.message, "Invalid hall ID");
    });

    it("should block seat creation without admin setup", async () => {
        const response = await request(app)
            .post("/api/seats")
            .send({
                row: "A",
                seatNumber: 1,
                seatType: "standard",
                status: "active"
            });

        assert.equal(response.status, 503);
        assert.equal(response.body.success, false);
    });

    it("should block admin seat retrieval without admin setup", async () => {
        const response = await request(app)
            .get("/api/seats/507f1f77bcf86cd799439011");

        assert.equal(response.status, 503);
        assert.equal(response.body.success, false);
    });

    it("should block seat updates without admin setup", async () => {
        const response = await request(app)
            .put("/api/seats/507f1f77bcf86cd799439011")
            .send({
                seatType: "premium"
            });

        assert.equal(response.status, 503);
        assert.equal(response.body.success, false);
    });

    it("should block seat deletion without admin setup", async () => {
        const response = await request(app)
            .delete("/api/seats/507f1f77bcf86cd799439011");

        assert.equal(response.status, 503);
        assert.equal(response.body.success, false);
    });

});