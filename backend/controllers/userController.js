const User = require("../models/User");
const { ok } = require("../utils/http");
const { pick } = require("../utils/validate");

const getMe = async (req, res) => ok(res, { user: await User.findById(req.user.id) });

const updateMe = async (req, res) => {
    const user = await User.findById(req.user.id);
    
    user.set(pick(req.body, ["name", "phone"]));
    await user.save();
    return ok(res, { user }, "Profile updated");
};

module.exports = { getMe, updateMe };