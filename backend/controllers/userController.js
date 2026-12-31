const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const User = require("../models/User");
const { ok, fail } = require("../utils/http");
const { isText, isPassword, pick } = require("../utils/validate");
const getMe = async (req, res) => ok(res, { user: await User.findById(req.user.id) });

const updateMe = async (req, res) => {
    const user = await User.findById(req.user.id);
    
    user.set(pick(req.body, ["name", "phone"]));
    await user.save();
    return ok(res, { user }, "Profile updated");
};

const PAGE_SIZE = 10;
const ROLES = ["customer", "admin"];
const STATUSES = ["active", "inactive"];

// Search text is matched literally, so it cannot be used to build a slow regular expression
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const listUsers = async (req, res) => {
    const { q, role, status } = req.query;
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);

    const filter = {};
    if (typeof q === "string" && q.trim()) {
        const pattern = new RegExp(escapeRegex(q.trim().slice(0, 80)), "i");
        filter.$or = [{ name: pattern }, { email: pattern }];
    }
    if (ROLES.includes(role)) filter.role = role;
    if (STATUSES.includes(status)) filter.status = status;

    const [users, total] = await Promise.all([
        User.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE),
        User.countDocuments(filter)
    ]);
    const pages = Math.max(Math.ceil(total / PAGE_SIZE), 1);

    return ok(res, { users, total, page, pages });
};

module.exports = { getMe, updateMe, listUsers };