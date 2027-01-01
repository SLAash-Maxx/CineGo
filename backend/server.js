
require("dotenv").config();

if ((process.env.JWT_SECRET || "").length < 32) {
    console.error("Startup failed: set JWT_SECRET to at least 32 characters");
    process.exit(1);
}

const http = require("http");
const { Server } = require("socket.io");

const app = require("./app");
const { seatSocketAuth } = require("./middleware/seatSocketAuth");
const connectDB = require("./config/db");
const { registerShowtimeSocketHandlers } = require("./sockets/showtimeSocket");

const {
    createSeatExpiryScheduler
} = require("./services/seatExpiryScheduler");

const {
    createBookingExpiryScheduler
} = require("./services/bookingExpiryScheduler");

const {
    registerSeatSocket
} = require("./sockets/seatSocket");

const server = http.createServer(app);

const CLIENT_URL =
    process.env.CLIENT_URL || "http://localhost:5173";

const io = new Server(server, {
    cors: {
        origin: CLIENT_URL,
        methods: ["GET", "POST"]
    },
    transports: ["websocket"]
});

app.set("io", io);
registerShowtimeSocketHandlers(io);

// Authenticate clients before registering socket events.
io.use(seatSocketAuth);

io.on("connection", (socket) => {

    console.log("Client connected:", socket.id);

    registerSeatSocket(socket);

    socket.on("disconnect", () => {
        console.log("Client disconnected:", socket.id);
    });
});

const PORT = process.env.PORT || 5000;

const seatExpiryScheduler =
    createSeatExpiryScheduler({ io });

const bookingExpiryScheduler =
    createBookingExpiryScheduler({ io });

server.once("close", () => {
    seatExpiryScheduler.stop();
    bookingExpiryScheduler.stop();
});

const startServer = async () => {

    try {

        await connectDB();

        server.listen(PORT, () => {

            console.log(
                `CineGo server running on port ${PORT}`
            );

            seatExpiryScheduler.start();
            bookingExpiryScheduler.start();

            console.log(
                "Booking expiry scheduler started"
            );

            console.log(
                "Seat expiry scheduler started"
            );
        });

    } catch (error) {

        seatExpiryScheduler.stop();
        bookingExpiryScheduler.stop();

        console.error(
            "Startup failed:",
            error.message
        );

        process.exit(1);
    }
};

startServer();
