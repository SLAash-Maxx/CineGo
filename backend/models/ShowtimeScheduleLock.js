const mongoose = require("mongoose");

// A transaction increments this hall-specific document before checking overlaps.
// Concurrent schedule writes for the same hall contend on the same document.
const scheduleLockSchema = new mongoose.Schema({
    hallId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        unique: true,
        index: true
    },
    revision: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.models.ShowtimeScheduleLock ||
    mongoose.model("ShowtimeScheduleLock", scheduleLockSchema);
