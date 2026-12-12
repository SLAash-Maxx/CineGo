const mongoose = require("mongoose");

const seatSchema = new mongoose.Schema(
    {
        hallId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Hall",
            required: true
        },
        row: {
            type: String,
            required: true,
            trim: true
        },
        seatNumber: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Seat number must be a whole number"
            }
        },
        seatType: {
            type: String,
            enum: ["standard", "premium"],
            default: "standard"
        },
        status: {
            type: String,
            enum: ["active", "unavailable"],
            default: "active"
        }
    },
    {
        timestamps: true
    }
);

seatSchema.index(
    { hallId: 1, row: 1, seatNumber: 1 },
    { unique: true }
);

module.exports = mongoose.model("Seat", seatSchema);

