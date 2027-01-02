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

const findUser = async (id) => (mongoose.isObjectIdOrHexString(id) ? User.findById(id) : null);

const getUser = async (req, res) => {
    const user = await findUser(req.params.id);
    return user ? ok(res, { user }) : fail(res, 404, "User not found");
};

const createUser = async (req, res) => {
    const { name, email, password } = req.body ?? {};
    if (!isText(name) || !isText(email) || !isPassword(password)) {
        return fail(res, 400, "Name, email and a password of 8 to 72 characters are required");
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
        ...pick(req.body, ["name", "email", "phone", "role", "status"]),
        passwordHash
    });
    return ok(res, { user }, "User created", 201);
};

const updateUser = async (req, res) => {
    const user = await findUser(req.params.id);
    if (!user) return fail(res, 404, "User not found");

    const changes = pick(req.body, ["name", "email", "phone", "role", "status"]);
    const losesAdmin = (changes.role !== undefined && changes.role !== "admin") ||
        (changes.status !== undefined && changes.status !== "active");
    // An admin cannot lock themselves out, so one active admin always remains
    if (user.id === req.user.id && losesAdmin) {
        return fail(res, 409, "You cannot remove your own admin access");
    }

    user.set(changes);
    await user.save();
    return ok(res, { user }, "User updated");
};

const deactivateUser = async (req, res) => {
    const user = await findUser(req.params.id);
    if (!user) return fail(res, 404, "User not found");
    if (user.id === req.user.id) return fail(res, 409, "You cannot deactivate your own account");

    user.status = "inactive";
    await user.save();
    return ok(res, { user }, "User deactivated");
};

module.exports = { getMe, updateMe, listUsers, getUser, createUser, updateUser, deactivateUser };
