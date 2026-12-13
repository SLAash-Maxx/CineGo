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

module.exports = { register };