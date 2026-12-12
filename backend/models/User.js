const { Schema, model } = require("mongoose");

const userSchema = new Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 80 },
        email: {
            type: String, required: true, unique: true, lowercase: true, trim: true,
            match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid email"]
        },
        passwordHash: { type: String, required: true, select: false },
        phone: { type: String, trim: true, maxlength: 20, default: "" },
        role: { type: String, enum: ["customer", "admin"], default: "customer" },
        status: { type: String, enum: ["active", "inactive"], default: "active" }
    },
    { timestamps: true }
);


userSchema.set("toJSON", {
    transform: (doc, ret) => {
        delete ret.passwordHash;
        return ret;
    }
});

module.exports = model("User", userSchema);