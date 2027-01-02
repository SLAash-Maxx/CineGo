require("dotenv").config();
const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");
const { isText, isPassword } = require("../utils/validate");

const ensureUser = async ({ name, email, password, role }) => {
    const existing = await User.findOne({ email });
    if (existing) {
        existing.set({ role, status: "active" }); // the password is left as it was
        await existing.save();
        return console.log(`Updated ${email}`);
    }
    await User.create({ name, email, role, passwordHash: await bcrypt.hash(password, 10) });
    console.log(`Created ${email}`);
};

const run = async () => {
    const { ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_PASSWORD } = process.env;
    if (!isText(ADMIN_EMAIL) || !isPassword(ADMIN_PASSWORD)) {
        throw new Error("Set ADMIN_EMAIL and an ADMIN_PASSWORD of 8 to 72 characters");
    }
    await connectDB();
    await ensureUser({ name: "CineGo Admin", email: ADMIN_EMAIL.trim().toLowerCase(), password: ADMIN_PASSWORD, role: "admin" });

    if (isPassword(DEMO_PASSWORD)) {
        for (const name of ["Demo Nimal", "Demo Kamala", "Demo Ravi"]) {
            const email = `${name.toLowerCase().replace(" ", ".")}@cinego.test`;
            await ensureUser({ name, email, password: DEMO_PASSWORD, role: "customer" });
        }
    }
};

run()
    .catch((error) => { console.error(error.message); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());