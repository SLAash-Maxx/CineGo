const crypto = require("crypto");

const decodeBase64Url = (input) => {
    const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + "=".repeat(padLength);
    return Buffer.from(padded, "base64").toString("utf8");
};

const verifyJwtToken = (token, secret) => {
    const parts = token.split(".");
    if (parts.length !== 3) {
        return null;
    }

    const [encodedHeader, encodedPayload, encodedSignature] = parts;
    const expectedSignature = crypto
        .createHmac("sha256", secret)
        .update(`${encodedHeader}.${encodedPayload}`)
        .digest("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");

    const sigBuffer = Buffer.from(encodedSignature);
    const expectedBuffer = Buffer.from(expectedSignature);

    if (
        sigBuffer.length !== expectedBuffer.length ||
        !crypto.timingSafeEqual(sigBuffer, expectedBuffer)
    ) {
        return null;
    }

    try {
        const header = JSON.parse(decodeBase64Url(encodedHeader));
        if (header.alg !== "HS256") {
            return null;
        }
        const payload = JSON.parse(decodeBase64Url(encodedPayload));
        if (payload.exp && Date.now() >= payload.exp * 1000) {
            return null;
        }
        return payload;
    } catch {
        return null;
    }
};

const requireMovieAdmin = (req, res, next) => {
    if (req.user) {
        if (req.user.role !== "admin") {
            return res.status(403).json({
                success: false,
                message: "Admin access is required",
                errors: []
            });
        }
        return next();
    }

    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Authentication token is required",
            errors: []
        });
    }

    const token = authHeader.slice(7).trim();
    const secret = process.env.JWT_SECRET || "cinego-dev-secret";
    const payload = verifyJwtToken(token, secret);

    if (!payload) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired authentication token",
            errors: []
        });
    }

    if (payload.role !== "admin") {
        return res.status(403).json({
            success: false,
            message: "Admin access is required",
            errors: []
        });
    }

    req.user = payload;
    return next();
};

module.exports = {
    requireMovieAdmin
};