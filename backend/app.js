const express = require("express");
const cors = require("cors");
const movieRoutes = require("./routes/movieRoutes");

const app = express();

const CLIENT_URL =
    process.env.CLIENT_URL || "http://localhost:5173";

app.use(cors({ origin: CLIENT_URL }));
app.use(express.json());

app.use("/api/showtimes", require("./routes/showtimeRoutes"));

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

app.use("/api/movies", movieRoutes);

module.exports = app;