export function getRemainingSeconds(
    expiresAt,
    now = Date.now()
) {
    if (
        typeof expiresAt !== "string" ||
        !expiresAt.trim()
    ) {
        throw new Error("Invalid hold expiry time.");
    }

    const expiry = Date.parse(expiresAt);

    if (
        !Number.isFinite(expiry) ||
        !Number.isFinite(now)
    ) {
        throw new Error("Invalid hold expiry time.");
    }

    return Math.max(
        0,
        Math.ceil((expiry - now) / 1000)
    );
}

export function formatHoldCountdown(seconds) {
    if (
        !Number.isSafeInteger(seconds) ||
        seconds < 0
    ) {
        throw new Error("Invalid countdown value.");
    }

    const minutes = Math.floor(seconds / 60);
    const remaining = seconds % 60;

    return (
        String(minutes).padStart(2, "0") +
        ":" +
        String(remaining).padStart(2, "0")
    );
}

export function isHoldExpired(
    expiresAt,
    now = Date.now()
) {
    return getRemainingSeconds(
        expiresAt,
        now
    ) === 0;
}

export function validateHoldResponse(
    response,
    showtimeId,
    requestedSeatIds,
    now = Date.now()
) {
    const data = response?.data;

    if (
        response?.success !== true ||
        !data ||
        typeof data.showtimeId !== "string" ||
        typeof showtimeId !== "string" ||
        data.showtimeId.toLowerCase() !==
            showtimeId.toLowerCase()
    ) {
        throw new Error("Invalid seat hold response.");
    }

    if (
        !Array.isArray(data.seatIds) ||
        !Array.isArray(requestedSeatIds) ||
        requestedSeatIds.length === 0 ||
        data.seatIds.length !== requestedSeatIds.length
    ) {
        throw new Error("Invalid held seat collection.");
    }

    const normalize = (id) => {
        if (
            typeof id !== "string" ||
            !/^[a-fA-F0-9]{24}$/.test(id)
        ) {
            throw new Error("Invalid held seat ID.");
        }

        return id.toLowerCase();
    };

    const expected = new Set(
        requestedSeatIds.map(normalize)
    );

    const actual = new Set(
        data.seatIds.map(normalize)
    );

    if (
        expected.size !== requestedSeatIds.length ||
        actual.size !== data.seatIds.length ||
        [...expected].some((id) => !actual.has(id))
    ) {
        throw new Error("Held seats do not match selection.");
    }

    if (isHoldExpired(data.expiresAt, now)) {
        throw new Error("Seat hold has already expired.");
    }

    return {
        showtimeId: data.showtimeId,
        seatIds: [...actual],
        expiresAt: data.expiresAt,
        totalSeats: actual.size
    };
}
