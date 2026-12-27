const jwt = require("jsonwebtoken");

function authenticateShowtimeRequest(req, res, next) {
    // Member 1's auth middleware can replace this adapter once its shared contract is merged.
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;

    if (!token) {
        return res.status(401).json({
            success: false, message: "Authentication required.", errors: []
        });
    }

    if (!process.env.JWT_SECRET) {
        return res.status(500).json({
            success: false, message: "Authentication is not configured.", errors: []
        });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded.user || decoded;
        next();
    } catch {
        return res.status(401).json({
            success: false, message: "Invalid or expired token.", errors: []
        });
    }
}

function requireShowtimeAdmin(req, res, next) {
    const role = req.user?.role;
    if (role !== "admin") {
        return res.status(403).json({
            success: false, message: "Administrator access required.", errors: []
        });
    }
    next();
}

module.exports = {
    authenticateShowtimeRequest,
    requireShowtimeAdmin
};
