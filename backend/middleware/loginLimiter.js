const { fail } = require("../utils/http");

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const attempts = new Map();


module.exports = (req, res, next) => {
    const now = Date.now();
    for (const [ip, old] of attempts) {
    if (now > old.resetAt) attempts.delete(ip);
    }
    let entry = attempts.get(req.ip);
    if (!entry || now > entry.resetAt) entry = { count: 0, resetAt: now + WINDOW_MS };
    entry.count += 1;
    attempts.set(req.ip, entry);
    if (entry.count > MAX_ATTEMPTS) return fail(res, 429, "Too many attempts, try again later");
    next();
};