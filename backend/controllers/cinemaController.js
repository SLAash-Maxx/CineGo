const mongoose = require("mongoose");
const Cinema = require("../models/Cinema");

const ALLOWED_CINEMA_FIELDS = [
    "name",
    "location",
    "address",
    "contactNumber",
    "status"
];

const escapeRegex = (value) =>
    value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const formatValidationErrors = (error) => {
    if (!error || !error.errors) {
        return [];
    }

    return Object.values(error.errors).map((err) => ({
        field: err.path,
        message: err.message
    }));
};

const pickAllowedFields = (source, allowedFields) => {
    const picked = {};

    if (!source || typeof source !== "object") {
        return picked;
    }

    for (const field of allowedFields) {
        if (source[field] !== undefined) {
            picked[field] = source[field];
        }
    }

    return picked;
};

const getCinemas = async (req, res) => {
    try {
        const filter = {};
        const { status, location, search } = req.query;

        if (status !== undefined && status !== "" && status !== "all") {
            if (!Cinema.STATUSES.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid status filter",
                    errors: [
                        {
                            field: "status",
                            message: "Status must be 'active', 'inactive', or 'all'"
                        }
                    ]
                });
            }
            filter.status = status;
        }

        if (typeof location === "string" && location.trim() !== "") {
            filter.location = new RegExp(escapeRegex(location.trim()), "i");
        }

        if (typeof search === "string" && search.trim() !== "") {
            const pattern = new RegExp(escapeRegex(search.trim()), "i");
            filter.$or = [
                { name: pattern },
                { location: pattern },
                { address: pattern }
            ];
        }

        const cinemas = await Cinema.find(filter).sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            message: "Cinemas fetched successfully",
            data: cinemas
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch cinemas",
            errors: []
        });
    }
};

const getCinemaById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid cinema ID",
                errors: [
                    {
                        field: "id",
                        message: "Cinema ID must be a valid ObjectId"
                    }
                ]
            });
        }

        const cinema = await Cinema.findById(id);

        if (!cinema) {
            return res.status(404).json({
                success: false,
                message: "Cinema not found",
                errors: []
            });
        }

        return res.status(200).json({
            success: true,
            message: "Cinema fetched successfully",
            data: cinema
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch cinema",
            errors: []
        });
    }
};

const createCinema = async (req, res) => {
    try {
        const payload = pickAllowedFields(req.body, ALLOWED_CINEMA_FIELDS);
        const cinemaDoc = new Cinema(payload);
        await cinemaDoc.validate();

        const createdCinema = await Cinema.create(payload);

        return res.status(201).json({
            success: true,
            message: "Cinema created successfully",
            data: createdCinema
        });
    } catch (error) {
        if (error && error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Validation failed",
                errors: formatValidationErrors(error)
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to create cinema",
            errors: []
        });
    }
};

const updateCinema = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid cinema ID",
                errors: [
                    {
                        field: "id",
                        message: "Cinema ID must be a valid ObjectId"
                    }
                ]
            });
        }

        const updates = pickAllowedFields(req.body, ALLOWED_CINEMA_FIELDS);
        const fieldsToUpdate = Object.keys(updates);

        if (fieldsToUpdate.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid fields provided for update",
                errors: [
                    {
                        field: "body",
                        message: "Provide at least one allowed cinema field to update"
                    }
                ]
            });
        }

        const validationDoc = new Cinema(updates);
        await validationDoc.validate(fieldsToUpdate);

        const updatedCinema = await Cinema.findByIdAndUpdate(
            id,
            { $set: updates },
            { new: true, runValidators: true }
        );

        if (!updatedCinema) {
            return res.status(404).json({
                success: false,
                message: "Cinema not found",
                errors: []
            });
        }

        return res.status(200).json({
            success: true,
            message: "Cinema updated successfully",
            data: updatedCinema
        });
    } catch (error) {
        if (error && error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Validation failed",
                errors: formatValidationErrors(error)
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to update cinema",
            errors: []
        });
    }
};

const deactivateCinema = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid cinema ID",
                errors: [
                    {
                        field: "id",
                        message: "Cinema ID must be a valid ObjectId"
                    }
                ]
            });
        }

        const existingCinema = await Cinema.findById(id);

        if (!existingCinema) {
            return res.status(404).json({
                success: false,
                message: "Cinema not found",
                errors: []
            });
        }

        if (existingCinema.status === "inactive") {
            return res.status(200).json({
                success: true,
                message: "Cinema is already inactive",
                data: existingCinema
            });
        }

        const deactivatedCinema = await Cinema.findByIdAndUpdate(
            id,
            { $set: { status: "inactive" } },
            { new: true, runValidators: true }
        );

        return res.status(200).json({
            success: true,
            message: "Cinema deactivated successfully",
            data: deactivatedCinema
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to deactivate cinema",
            errors: []
        });
    }
};

module.exports = {
    getCinemas,
    getCinemaById,
    createCinema,
    updateCinema,
    deactivateCinema
};
