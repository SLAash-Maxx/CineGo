const express = require("express");
const cors = require("cors");

const app = express();

const CLIENT_URL =
    process.env.CLIENT_URL || "http://localhost:5173";

app.use(cors({ origin: CLIENT_URL }));
app.use(express.json());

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

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/users", require("./routes/userRoutes"));
app.use(require("./middleware/errorHandler"));

module.exports = app;