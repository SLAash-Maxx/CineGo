export function getSeatExpiryFeedback(seconds) {
    if (
        !Number.isSafeInteger(seconds) ||
        seconds < 0
    ) {
        throw new Error("Invalid remaining time.");
    }

    if (seconds === 0) {
        return {
            level: "expired",
            message: "Your reservation has expired."
        };
    }

    if (seconds <= 15) {
        return {
            level: "urgent",
            message: "15 seconds or less remaining. Your seats will be released shortly."
        };
    }

    if (seconds <= 60) {
        return {
            level: "warning",
            message: "One minute or less remaining on your reservation."
        };
    }

    return {
        level: "normal",
        message: ""
    };
}
