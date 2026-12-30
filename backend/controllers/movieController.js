const mongoose = require("mongoose");
const Movie = require("../models/Movie");

const ALLOWED_STATUSES = ["coming_soon", "now_showing", "inactive"];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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

const validateMovieInput = (body, { isPartial = false } = {}) => {
    const safeBody =
        body && typeof body === "object" && !Array.isArray(body) ? body : {};
    const errors = [];
    const data = {};

    if (!isPartial || safeBody.title !== undefined) {
        const title = typeof safeBody.title === "string" ? safeBody.title.trim() : "";
        if (!title) {
            errors.push("Movie title is required");
        } else if (title.length > 200) {
            errors.push("Movie title cannot exceed 200 characters");
        } else {
            data.title = title;
        }
    }

    if (!isPartial || safeBody.description !== undefined) {
        const description =
            typeof safeBody.description === "string" ? safeBody.description.trim() : "";
        if (!description) {
            errors.push("Movie description is required");
        } else if (description.length > 2000) {
            errors.push("Movie description cannot exceed 2000 characters");
        } else {
            data.description = description;
        }
    }

    if (!isPartial || safeBody.genre !== undefined) {
        if (!Array.isArray(safeBody.genre) || safeBody.genre.length === 0) {
            errors.push("Genre must be a non-empty list");
        } else {
            const cleanedGenres = safeBody.genre
                .filter((item) => typeof item === "string")
                .map((item) => item.trim())
                .filter(Boolean);

            if (cleanedGenres.length === 0 || cleanedGenres.length !== safeBody.genre.length) {
                errors.push("Each genre must be a valid non-empty string");
            } else {
                const seen = new Set();
                const uniqueGenres = [];
                for (const item of cleanedGenres) {
                    const normalized = item.toLowerCase();
                    if (!seen.has(normalized)) {
                        seen.add(normalized);
                        uniqueGenres.push(item);
                    }
                }
                data.genre = uniqueGenres;
            }
        }
    }

    if (!isPartial || safeBody.duration !== undefined) {
        if (
            safeBody.duration === undefined ||
            safeBody.duration === null ||
            safeBody.duration === "" ||
            typeof safeBody.duration === "boolean"
        ) {
            errors.push("Duration is required");
        } else {
            const parsedDuration = Number(safeBody.duration);
            if (!Number.isInteger(parsedDuration) || parsedDuration < 1 || parsedDuration > 600) {
                errors.push("Duration must be a whole number between 1 and 600 minutes");
            } else {
                data.duration = parsedDuration;
            }
        }
    }

    if (!isPartial || safeBody.language !== undefined) {
        const language = typeof safeBody.language === "string" ? safeBody.language.trim() : "";
        if (!language) {
            errors.push("Language is required");
        } else if (language.length > 100) {
            errors.push("Language cannot exceed 100 characters");
        } else {
            data.language = language;
        }
    }

    if (!isPartial || safeBody.releaseDate !== undefined) {
        const rawDate = safeBody.releaseDate;
        if (
            rawDate === undefined ||
            rawDate === null ||
            (typeof rawDate === "string" && !rawDate.trim())
        ) {
            errors.push("Release date is required");
        } else {
            const isSupportedDateType =
                typeof rawDate === "string" ||
                rawDate instanceof Date ||
                (typeof rawDate === "number" && Number.isFinite(rawDate));
            if (!isSupportedDateType) {
                errors.push("Release date must be a valid date");
            } else {
                const parsedDate = new Date(rawDate);
                if (Number.isNaN(parsedDate.getTime())) {
                    errors.push("Release date must be a valid date");
                } else {
                    data.releaseDate = parsedDate;
                }
            }
        }
    }

    if (!isPartial || safeBody.posterUrl !== undefined) {
        const posterUrl = typeof safeBody.posterUrl === "string" ? safeBody.posterUrl.trim() : "";
        if (safeBody.posterUrl !== undefined && typeof safeBody.posterUrl !== "string") {
            errors.push("Poster URL must be a string");
        } else if (!isValidHttpUrl(posterUrl)) {
            errors.push("Poster URL must be a valid http or https URL");
        } else {
            data.posterUrl = posterUrl;
        }
    }

    if (!isPartial || safeBody.trailerUrl !== undefined) {
        const trailerUrl =
            typeof safeBody.trailerUrl === "string" ? safeBody.trailerUrl.trim() : "";
        if (safeBody.trailerUrl !== undefined && typeof safeBody.trailerUrl !== "string") {
            errors.push("Trailer URL must be a string");
        } else if (!isValidHttpUrl(trailerUrl)) {
            errors.push("Trailer URL must be a valid http or https URL");
        } else {
            data.trailerUrl = trailerUrl;
        }
    }

    if (!isPartial || safeBody.status !== undefined) {
        const status = safeBody.status !== undefined ? safeBody.status : "coming_soon";
        if (typeof status !== "string" || !ALLOWED_STATUSES.includes(status)) {
            errors.push("Status must be coming_soon, now_showing, or inactive");
        } else {
            data.status = status;
        }
    }

    return { errors, data };
};

const getMovies = async (req, res) => {
    try {
        const { search, genre, status, includeInactive } = req.query;
        const filter = {};

        if (status !== undefined && status !== "") {
            if (typeof status !== "string" || !ALLOWED_STATUSES.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid movie status filter",
                    errors: ["Status must be coming_soon, now_showing, or inactive"]
                });
            }
            filter.status = status;
        } else if (includeInactive !== "true") {
            filter.status = { $ne: "inactive" };
        }

        if (typeof genre === "string" && genre.trim()) {
            filter.genre = { $regex: new RegExp(`^${escapeRegex(genre.trim())}$`, "i") };
        }

        if (typeof search === "string" && search.trim()) {
            const searchRegex = new RegExp(escapeRegex(search.trim()), "i");
            filter.$or = [
                { title: searchRegex },
                { description: searchRegex },
                { language: searchRegex }
            ];
        }

        const movies = await Movie.find(filter).sort({ releaseDate: -1, createdAt: -1 });

        return res.status(200).json({
            success: true,
            message: "Movies fetched successfully",
            data: movies
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch movies",
            errors: []
        });
    }
};

const getMovieById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid movie ID",
                errors: ["Movie ID must be a valid ObjectId"]
            });
        }

        const movie = await Movie.findById(id);

        if (!movie) {
            return res.status(404).json({
                success: false,
                message: "Movie not found",
                errors: []
            });
        }

        return res.status(200).json({
            success: true,
            message: "Movie fetched successfully",
            data: movie
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch movie",
            errors: []
        });
    }
};

const createMovie = async (req, res) => {
    try {
        const { errors, data } = validateMovieInput(req.body || {});

        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid movie data",
                errors
            });
        }

        const movie = await Movie.create(data);

        return res.status(201).json({
            success: true,
            message: "Movie created successfully",
            data: movie
        });
    } catch (error) {
        if (error.name === "ValidationError") {
            const validationErrors = Object.values(error.errors).map((item) => item.message);
            return res.status(400).json({
                success: false,
                message: "Invalid movie data",
                errors: validationErrors
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to create movie",
            errors: []
        });
    }
};

const updateMovie = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid movie ID",
                errors: ["Movie ID must be a valid ObjectId"]
            });
        }

        const { errors, data } = validateMovieInput(req.body || {}, { isPartial: true });

        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid movie update data",
                errors
            });
        }

        if (Object.keys(data).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid fields provided for update",
                errors: ["Provide at least one valid movie field to update"]
            });
        }

        const movie = await Movie.findByIdAndUpdate(
            id,
            { $set: data },
            { new: true, runValidators: true }
        );

        if (!movie) {
            return res.status(404).json({
                success: false,
                message: "Movie not found",
                errors: []
            });
        }

        return res.status(200).json({
            success: true,
            message: "Movie updated successfully",
            data: movie
        });
    } catch (error) {
        if (error.name === "ValidationError") {
            const validationErrors = Object.values(error.errors).map((item) => item.message);
            return res.status(400).json({
                success: false,
                message: "Invalid movie update data",
                errors: validationErrors
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to update movie",
            errors: []
        });
    }
};

const deleteMovie = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid movie ID",
                errors: ["Movie ID must be a valid ObjectId"]
            });
        }

        const movie = await Movie.findById(id);

        if (!movie) {
            return res.status(404).json({
                success: false,
                message: "Movie not found",
                errors: []
            });
        }

        let referencedCount = 0;
        if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
            referencedCount = await mongoose.connection.db
                .collection("showtimes")
                .countDocuments({ movieId: movie._id });
        }

        if (movie.status === "inactive") {
            return res.status(200).json({
                success: true,
                message: "Movie is already inactive",
                data: movie
            });
        }

        movie.status = "inactive";
        await movie.save();

        const message =
            referencedCount > 0
                ? "Movie is referenced by existing showtimes and was safely deactivated"
                : "Movie deactivated successfully";

        return res.status(200).json({
            success: true,
            message,
            data: movie
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to deactivate movie",
            errors: []
        });
    }
};

module.exports = {
    getMovies,
    getMovieById,
    createMovie,
    updateMovie,
    deleteMovie,
    validateMovieInput
};