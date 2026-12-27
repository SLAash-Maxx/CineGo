const mongoose = require("mongoose");

const showtimeSchema = new mongoose.Schema({
    movieId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Movie",
        required: true,
        index: true
    },
    hallId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Hall",
        required: true,
        index: true
    },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    ticketPrice: { type: Number, required: true, min: 0.01 },
    status: {
        type: String,
        enum: ["scheduled", "cancelled", "completed"],
        default: "scheduled",
        index: true
    }
}, { timestamps: true });

showtimeSchema.index({ hallId: 1, startTime: 1, endTime: 1 });
showtimeSchema.index({ movieId: 1, startTime: 1, status: 1 });

module.exports = mongoose.models.Showtime ||
    mongoose.model("Showtime", showtimeSchema);
