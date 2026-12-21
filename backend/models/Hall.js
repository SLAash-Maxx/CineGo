const mongoose = require("mongoose");

const HALL_STATUSES = ["active", "inactive"];

const hallSchema = new mongoose.Schema(
    {
        cinemaId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Cinema",
            required: [true, "Parent cinemaId is required"]
        },
        name: {
            type: String,
            required: [true, "Hall name is required"],
            trim: true,
            minlength: [1, "Hall name must be at least 1 character"],
            maxlength: [80, "Hall name cannot exceed 80 characters"]
        },
        screenType: {
            type: String,
            required: [true, "Screen type is required"],
            trim: true,
            minlength: [2, "Screen type must be at least 2 characters"],
            maxlength: [50, "Screen type cannot exceed 50 characters"]
        },
        status: {
            type: String,
            enum: {
                values: HALL_STATUSES,
                message: "Status must be either 'active' or 'inactive'"
            },
            default: "active"
        }
    },
    {
        timestamps: true
    }
);

hallSchema.index({ cinemaId: 1, name: 1 }, { unique: true });
hallSchema.index({ cinemaId: 1, status: 1 });

hallSchema.statics.STATUSES = HALL_STATUSES;

const Hall =
    mongoose.models.Hall || mongoose.model("Hall", hallSchema);

module.exports = Hall;
