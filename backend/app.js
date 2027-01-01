const seatRoutes = require("./routes/seatRoutes");

const express = require("express");
const cors = require("cors");
const movieRoutes = require("./routes/movieRoutes");
const cinemaRoutes = require("./routes/cinemaRoutes");
const hallRoutes = require("./routes/hallRoutes");
const {
    createBookingService
} = require("./services/bookingService");

const {
    createBookingRoutes
} = require("./routes/bookingRoutes");

const bookingRepository = require("./repositories/bookingRepository");

const {
    requireAuth
} = require("./middleware/auth");

const bookingService = createBookingService(
    bookingRepository
);
const app = express();
app.disable("x-powered-by");
// Behind Nginx, read the real client address so users don't share one login limit
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);

const CLIENT_URL =
    process.env.CLIENT_URL || "http://localhost:5173";

app.use(cors({ origin: CLIENT_URL }));
app.use(express.json());

app.use("/api/seats", seatRoutes);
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

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/users", require("./routes/userRoutes"));
app.use("/api/movies", movieRoutes);
app.use("/api/cinemas", cinemaRoutes);
app.use("/api/halls", hallRoutes);
app.use(
    "/api/bookings",
    createBookingRoutes({
        bookingService,
        authenticate: requireAuth
    })
);
app.use(require("./middleware/errorHandler"));

module.exports = app;