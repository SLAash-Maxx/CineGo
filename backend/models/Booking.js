const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");

const bookingSchema = new mongoose.Schema(
    {
        bookingReference: {
            type: String,
            required: true,
            unique: true,
            immutable: true,
            default: () => `CG-${randomUUID().toUpperCase()}`
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        showtimeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Showtime",
            required: true
        },

        seatIds: {
            type: [{
                type: mongoose.Schema.Types.ObjectId,
                ref: "Seat",
                required: true
            }],
            required: true,
            validate: {
                validator: function (seats) {
                    return Array.isArray(seats) &&
                        seats.length > 0 &&
                        seats.every(seat => seat != null) &&
                        new Set(seats.map(String)).size === seats.length;
                },
                message: "Select at least one seat without duplicates"
            }
        },

        totalAmount: {
            type: Number,
            required: true,
            min: 0,
            validate: {
                validator: Number.isFinite,
                message: "Total amount must be a finite number"
            }
        },

        paymentStatus: {
            type: String,
            enum: ["pending", "paid", "failed", "refunded"],
            default: "pending",
            required: true
        },

        bookingStatus: {
            type: String,
            enum: ["pending", "confirmed", "cancelled"],
            default: "pending",
            required: true
        },

        checkInStatus: {
            type: String,
            enum: ["not_checked_in", "checked_in"],
            default: "not_checked_in",
            required: true
        },

        checkedInAt: {
            type: Date,
            default: null
        },

        checkedInBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        expiresAt: {
            type: Date,
            default: null
        },
        
        deletedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

bookingSchema.index({ userId: 1, createdAt: -1 });
bookingSchema.index({ showtimeId: 1, bookingStatus: 1 });
bookingSchema.index({ bookingStatus: 1, expiresAt: 1 });

module.exports = mongoose.model("Booking", bookingSchema);