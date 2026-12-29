const mongoose = require("mongoose");

const isValidHttpUrl = (value) => {
    if (!value) {
        return true;
    }
    try {
        const parsed = new URL(value);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
};

const movieSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, "Movie title is required"],
            trim: true,
            maxlength: [200, "Movie title cannot exceed 200 characters"]
        },
        description: {
            type: String,
            required: [true, "Movie description is required"],
            trim: true,
            maxlength: [2000, "Movie description cannot exceed 2000 characters"]
        },
        genre: {
            type: [String],
            required: [true, "At least one genre is required"],
            validate: {
                validator: (genres) =>
                    Array.isArray(genres) &&
                    genres.length > 0 &&
                    genres.every((item) => typeof item === "string" && item.trim().length > 0),
                message: "Genre must contain at least one valid category"
            }
        },
        duration: {
            type: Number,
            required: [true, "Duration is required"],
            min: [1, "Duration must be at least 1 minute"],
            max: [600, "Duration cannot exceed 600 minutes"],
            validate: {
                validator: Number.isInteger,
                message: "Duration must be a whole number in minutes"
            }
        },
        language: {
            type: String,
            required: [true, "Language is required"],
            trim: true,
            maxlength: [100, "Language cannot exceed 100 characters"]
        },
        releaseDate: {
            type: Date,
            required: [true, "Release date is required"]
        },
        posterUrl: {
            type: String,
            trim: true,
            default: "",
            validate: {
                validator: isValidHttpUrl,
                message: "Poster URL must be a valid http or https URL"
            }
        },
        trailerUrl: {
            type: String,
            trim: true,
            default: "",
            validate: {
                validator: isValidHttpUrl,
                message: "Trailer URL must be a valid http or https URL"
            }
        },
        status: {
            type: String,
            enum: {
                values: ["coming_soon", "now_showing", "inactive"],
                message: "Status must be coming_soon, now_showing, or inactive"
            },
            default: "coming_soon"
        }
    },
    {
        timestamps: true
    }
);

movieSchema.index({ status: 1, releaseDate: -1 });

module.exports = mongoose.model("Movie", movieSchema);