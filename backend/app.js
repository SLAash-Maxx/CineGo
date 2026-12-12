const seatRoutes = require("./routes/seatRoutes");

const express = require("express");
const cors = require("cors");

const app = express();

const CLIENT_URL =
    process.env.CLIENT_URL || "http://localhost:5173";

app.use(cors({ origin: CLIENT_URL }));
app.use(express.json());

app.use("/api/seats", seatRoutes);

app.get("/", (req, res) => {
    res.json({
        message: "CineGo Backend is running"
    });
});

app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "CineGo API is running"
    });
});

module.exports = app;