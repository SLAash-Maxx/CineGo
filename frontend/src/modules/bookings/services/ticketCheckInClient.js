const QR_TOKEN_PATTERN = /^CINEGO\.[^.\s]+\.[^.\s]+$/;

export function parseTicketScanInput(rawInput) {
    if (typeof rawInput !== "string") {
        throw new Error("Please enter a booking reference or scan a ticket QR code.");
    }

    const trimmed = rawInput.trim();

    if (!trimmed) {
        throw new Error("Please enter a booking reference or scan a ticket QR code.");
    }

    if (QR_TOKEN_PATTERN.test(trimmed)) {
        return { qrToken: trimmed };
    }

    return { bookingReference: trimmed };
}

export function normalizeTicketPayload(payload) {
    if (typeof payload === "string") {
        return parseTicketScanInput(payload);
    }

    if (!payload || typeof payload !== "object") {
        throw new Error("A QR token or booking reference is required.");
    }

    if (typeof payload.qrToken === "string" && payload.qrToken.trim()) {
        return { qrToken: payload.qrToken.trim() };
    }

    if (typeof payload.bookingReference === "string" && payload.bookingReference.trim()) {
        return { bookingReference: payload.bookingReference.trim() };
    }

    throw new Error("A QR token or booking reference is required.");
}

function createApiError(error, fallbackMessage) {
    const responseData = error?.response?.data;
    const message =
        responseData?.message ||
        error?.message ||
        fallbackMessage;

    const wrapped = new Error(message);
    if (error?.response?.status) {
        wrapped.status = error.response.status;
    }
    if (responseData?.data !== undefined) {
        wrapped.data = responseData.data;
    }
    return wrapped;
}

export function createTicketCheckInService(httpClient) {
    if (!httpClient) {
        throw new Error("An HTTP client instance is required.");
    }

    async function verifyTicket(payload, options = {}) {
        const body = normalizeTicketPayload(payload);
        const config = options.signal ? { signal: options.signal } : undefined;

        try {
            const response = await httpClient.post(
                "/api/bookings/ticket/verify",
                body,
                config
            );
            return response.data;
        } catch (error) {
            throw createApiError(error, "Failed to verify ticket.");
        }
    }

    async function checkInTicket(payload, options = {}) {
        const body = normalizeTicketPayload(payload);
        const config = options.signal ? { signal: options.signal } : undefined;

        try {
            const response = await httpClient.patch(
                "/api/bookings/ticket/check-in",
                body,
                config
            );
            return response.data;
        } catch (error) {
            throw createApiError(error, "Failed to check in ticket.");
        }
    }

    return {
        verifyTicket,
        checkInTicket
    };
}
