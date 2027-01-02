const { requireAuth, requireRole } = require("./auth");

module.exports = {
    authenticateShowtimeRequest: requireAuth,
    requireShowtimeAdmin: requireRole("admin")
};