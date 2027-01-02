const { isObjectId } = require("../utils/showtimeValidation");

function registerShowtimeSocketHandlers(io) {
    io.on("connection", (socket) => {
        socket.on("showtime:join", (showtimeId, ack) => {
            if (!isObjectId(showtimeId)) {
                if (typeof ack === "function") ack({ ok: false, error: "Invalid showtime ID." });
                return;
            }
            socket.join(`showtime:${showtimeId}`);
            if (typeof ack === "function") ack({ ok: true, room: `showtime:${showtimeId}` });
        });

        socket.on("showtime:leave", (showtimeId, ack) => {
            if (!isObjectId(showtimeId)) {
                if (typeof ack === "function") ack({ ok: false, error: "Invalid showtime ID." });
                return;
            }
            socket.leave(`showtime:${showtimeId}`);
            if (typeof ack === "function") ack({ ok: true });
        });

        socket.on("showtimes:subscribe", (ack) => {
            socket.join("showtimes:schedule");
            if (typeof ack === "function") ack({ ok: true, room: "showtimes:schedule" });
        });

        socket.on("showtimes:unsubscribe", (ack) => {
            socket.leave("showtimes:schedule");
            if (typeof ack === "function") ack({ ok: true });
        });
    });
}

module.exports = { registerShowtimeSocketHandlers };
