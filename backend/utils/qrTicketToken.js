const crypto = require("node:crypto");

const TOKEN_PREFIX = "CINEGO";
const SIGNATURE_LENGTH = 24;
const DEFAULT_SECRET = "cinego-ticket-secret";
const HEX_SIGNATURE_REGEX = /^[a-f0-9]{24}$/i;

function getQrTicketSecret() {
    return (
        process.env.QR_TICKET_SECRET ||
        process.env.JWT_SECRET ||
        DEFAULT_SECRET
    );
}

function computeSignature(bookingReference) {
    return crypto
        .createHmac("sha256", getQrTicketSecret())
        .update(bookingReference)
        .digest("hex")
        .slice(0, SIGNATURE_LENGTH);
}

function generateQrTicketToken(bookingReference) {
    if (
        typeof bookingReference !== "string" ||
        !bookingReference.trim()
    ) {
        throw new Error("Valid booking reference is required");
    }

    const normalizedRef = bookingReference.trim();
    const signature = computeSignature(normalizedRef);

    return `${TOKEN_PREFIX}.${normalizedRef}.${signature}`;
}

function verifyQrTicketToken(qrToken) {
    if (typeof qrToken !== "string" || !qrToken.trim()) {
        return {
            valid: false,
            bookingReference: null,
            error: "QR token is required"
        };
    }

    const parts = qrToken.trim().split(".");

    if (parts.length !== 3) {
        return {
            valid: false,
            bookingReference: null,
            error: "Malformed QR ticket token"
        };
    }

    const [prefix, bookingReference, providedSignature] = parts;

    if (
        prefix !== TOKEN_PREFIX ||
        !bookingReference ||
        !HEX_SIGNATURE_REGEX.test(providedSignature)
    ) {
        return {
            valid: false,
            bookingReference: null,
            error: "Malformed QR ticket token"
        };
    }

    const expectedSignature = computeSignature(bookingReference);
    const providedBuffer = Buffer.from(
        providedSignature.toLowerCase(),
        "utf8"
    );
    const expectedBuffer = Buffer.from(expectedSignature, "utf8");

    if (
        providedBuffer.length !== expectedBuffer.length ||
        !crypto.timingSafeEqual(providedBuffer, expectedBuffer)
    ) {
        return {
            valid: false,
            bookingReference: null,
            error: "Invalid QR ticket signature"
        };
    }

    return {
        valid: true,
        bookingReference
    };
}

module.exports = {
    generateQrTicketToken,
    verifyQrTicketToken
};
