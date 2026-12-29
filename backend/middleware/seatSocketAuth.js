const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");

const MAX_TIMER_DELAY = 2147483647;

function authenticationError(message, code) {
    const error = new Error(message);

    error.data = { code };

    return error;
}

function scheduleTokenExpiry(socket, expiresAt) {
    let timer;

    function checkExpiry() {
        const remaining = expiresAt - Date.now();

        if (remaining <= 0) {
            socket.disconnect(true);
            return;
        }

        timer = setTimeout(
            checkExpiry,
            Math.min(remaining, MAX_TIMER_DELAY)
        );

        timer.unref?.();
    }

    socket.once("disconnect", () => {
        clearTimeout(timer);
    });

    checkExpiry();
}

async function seatSocketAuth(socket, next) {

    const auth = socket.handshake?.auth || {};

    socket.data.user = null;
    socket.data.authExpiresAt = null;

    // Guests may subscribe to public seat availability.
    if (!Object.prototype.hasOwnProperty.call(auth, "token")) {
        return next();
    }

    const token = auth.token;

    if (
        typeof token !== "string" ||
        token.trim().length === 0 ||
        token.length > 8192
    ) {
        return next(
            authenticationError(
                "Invalid authentication token",
                "AUTH_INVALID"
            )
        );
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
        return next(
            authenticationError(
                "Authentication unavailable",
                "AUTH_UNAVAILABLE"
            )
        );
    }

    let payload;

    try {
        payload = jwt.verify(
            token,
            secret,
            { algorithms: ["HS256"] }
        );
    } catch (error) {
        const expired =
            error.name === "TokenExpiredError";

        return next(
            authenticationError(
                expired
                    ? "Authentication token expired"
                    : "Invalid authentication token",
                expired
                    ? "AUTH_EXPIRED"
                    : "AUTH_INVALID"
            )
        );
    }

    if (
        !payload ||
        typeof payload !== "object" ||
        typeof payload.sub !== "string" ||
        !mongoose.isObjectIdOrHexString(payload.sub) ||
        !Number.isSafeInteger(payload.exp) ||
        !Number.isSafeInteger(payload.exp * 1000)
    ) {
        return next(
            authenticationError(
                "Invalid authentication token",
                "AUTH_INVALID"
            )
        );
    }

    let user;

    try {
        user = await User.findById(payload.sub);
    } catch {
        return next(
            authenticationError(
                "Authentication unavailable",
                "AUTH_UNAVAILABLE"
            )
        );
    }

    if (
        !user ||
        user.status !== "active" ||
        !["customer", "admin"].includes(user.role)
    ) {
        return next(
            authenticationError(
                "Account not available",
                "AUTH_ACCOUNT_UNAVAILABLE"
            )
        );
    }

    const expiresAt = payload.exp * 1000;

    if (expiresAt <= Date.now()) {
        return next(
            authenticationError(
                "Authentication token expired",
                "AUTH_EXPIRED"
            )
        );
    }

    // Use the database identity and role only.
    socket.data.user = Object.freeze({
        id: String(user.id),
        role: user.role
    });

    socket.data.authExpiresAt = expiresAt;

    scheduleTokenExpiry(socket, expiresAt);

    return next();
}

module.exports = {
    seatSocketAuth
};
