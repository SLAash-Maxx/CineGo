const { requireAuth, requireRole } = require("./auth");

module.exports = { requireMovieAdmin: [requireAuth, requireRole("admin")] };
