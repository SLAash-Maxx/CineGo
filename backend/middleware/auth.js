const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { fail } = require("../utils/http");

const requireAuth = async (req, res, next) => {
    const [scheme, token] = (req.headers.authorization || "").split(" ");
    if (scheme !== "Bearer" || !token) return fail(res, 401, "Login required");

    let payload;
    try {
        payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    } catch {
        return fail(res, 401, "Invalid or expired token");
    }

    const user = await User.findById(payload.sub);
    if (!user || user.status !== "active") return fail(res, 401, "Account not available");

    req.user = { id: user.id, role: user.role };
    next();
};

const requireRole = (role) => (req, res, next) =>
    req.user?.role === role ? next() : fail(res, 403, "Access denied");

module.exports = { requireAuth, requireRole };