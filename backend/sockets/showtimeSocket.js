const { isObjectId } = require("../utils/showtimeValidation");

function registerShowtimeSocketHandlers(io) {
    io.on("connection", (socket) => {
        socket.on("showtime:join", (showtimeId) => {
            if (!isObjectId(showtimeId)) return;
            socket.join(`showtime:${showtimeId}`);
        });

        socket.on("showtime:leave", (showtimeId) => {
            if (!isObjectId(showtimeId)) return;
            socket.leave(`showtime:${showtimeId}`);
        });

        socket.on("showtimes:subscribe", () => {
            socket.join("showtimes:schedule");
        });

        socket.on("showtimes:unsubscribe", () => {
            socket.leave("showtimes:schedule");
        });
    });
}

module.exports = { registerShowtimeSocketHandlers };
