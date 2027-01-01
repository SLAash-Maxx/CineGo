const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const User = require("../models/User");
const { ok, fail } = require("../utils/http");
const { isText, isPassword } = require("../utils/validate");

const register = async (req, res) => {
    const { name, email, password, phone } = req.body ?? {};
    if (!isText(name) || !isText(email) || !isPassword(password)) {
        return fail(res, 400, "Name, email and a password of 8 to 72 characters are required");
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, phone, passwordHash });
    return ok(res, { user }, "Account created", 201);
};

// Compared against when the email is unknown, so both cases take about the same time
const DUMMY_HASH = bcrypt.hashSync("no-such-account", 10);

const login = async (req, res) => {
    const { email, password } = req.body ?? {};
    if (!isText(email) || !isText(password)) return fail(res, 400, "Email and password are required");

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+passwordHash");
    const matches = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
    const valid = Boolean(user) && matches;

    if (!valid || user.status !== "active") return fail(res, 401, "Invalid email or password");

    const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: "1d" });
    return ok(res, { token, user }, "Logged in");
};

module.exports = { register, login };