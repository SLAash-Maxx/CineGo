const mongoose = require("mongoose");

const CINEMA_STATUSES = ["active", "inactive"];
const CONTACT_NUMBER_PATTERN = /^[+]?[\d\s-]{7,20}$/;

const cinemaSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Cinema name is required"],
            trim: true,
            minlength: [2, "Cinema name must be at least 2 characters"],
            maxlength: [120, "Cinema name cannot exceed 120 characters"]
        },
        location: {
            type: String,
            required: [true, "Cinema location is required"],
            trim: true,
            minlength: [2, "Cinema location must be at least 2 characters"],
            maxlength: [100, "Cinema location cannot exceed 100 characters"]
        },
        address: {
            type: String,
            required: [true, "Cinema address is required"],
            trim: true,
            minlength: [5, "Cinema address must be at least 5 characters"],
            maxlength: [250, "Cinema address cannot exceed 250 characters"]
        },
        contactNumber: {
            type: String,
            required: [true, "Contact number is required"],
            trim: true,
            validate: {
                validator: (value) => {
                    if (typeof value !== "string") return false;
                    if (!CONTACT_NUMBER_PATTERN.test(value)) return false;
                    const digitCount = value.replace(/\D/g, "").length;
                    return digitCount >= 7 && digitCount <= 15;
                },
                message: "Contact number must be a valid phone number (7-15 digits)"
            }
        },
        status: {
            type: String,
            enum: {
                values: CINEMA_STATUSES,
                message: "Status must be either 'active' or 'inactive'"
            },
            default: "active"
        }
    },
    {
        timestamps: true
    }
);

cinemaSchema.index({ status: 1, location: 1 });

cinemaSchema.statics.STATUSES = CINEMA_STATUSES;

const Cinema =
    mongoose.models.Cinema || mongoose.model("Cinema", cinemaSchema);

module.exports = Cinema;
