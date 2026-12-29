const mongoose = require("mongoose");
const Cinema = require("../models/Cinema");
const Hall = require("../models/Hall");
const { attachDerivedCapacity } = require("../services/hallCapacityService");

const ALLOWED_HALL_FIELDS = [
    "cinemaId",
    "name",
    "screenType",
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

const validateActiveParentCinema = async (cinemaId) => {
    if (!mongoose.Types.ObjectId.isValid(cinemaId)) {
        return {
            status: 400,
            body: {
                success: false,
                message: "Invalid cinema ID",
                errors: [
                    {
                        field: "cinemaId",
                        message: "Parent cinemaId must be a valid ObjectId"
                    }
                ]
            }
        };
    }

    const parentCinema = await Cinema.findById(cinemaId);

    if (!parentCinema) {
        return {
            status: 404,
            body: {
                success: false,
                message: "Parent cinema not found",
                errors: [
                    {
                        field: "cinemaId",
                        message: "Referenced cinema does not exist"
                    }
                ]
            }
        };
    }

    if (parentCinema.status !== "active") {
        return {
            status: 400,
            body: {
                success: false,
                message: "Parent cinema is inactive",
                errors: [
                    {
                        field: "cinemaId",
                        message: "Cannot assign a hall to an inactive cinema"
                    }
                ]
            }
        };
    }

    return null;
};

const getHalls = async (req, res) => {
    try {
        const filter = {};
        const { cinemaId, status, screenType, search } = req.query;

        if (cinemaId !== undefined && cinemaId !== "") {
            if (!mongoose.Types.ObjectId.isValid(cinemaId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid cinema ID filter",
                    errors: [
                        {
                            field: "cinemaId",
                            message: "cinemaId must be a valid ObjectId"
                        }
                    ]
                });
            }
            filter.cinemaId = cinemaId;
        }

        if (status !== undefined && status !== "" && status !== "all") {
            if (!Hall.STATUSES.includes(status)) {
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

        if (typeof screenType === "string" && screenType.trim() !== "") {
            filter.screenType = new RegExp(`^${escapeRegex(screenType.trim())}$`, "i");
        }

        if (typeof search === "string" && search.trim() !== "") {
            const pattern = new RegExp(escapeRegex(search.trim()), "i");
            filter.$or = [
                { name: pattern },
                { screenType: pattern }
            ];
        }

        const halls = await Hall.find(filter).sort({ createdAt: -1 });
        const enrichedHalls = await attachDerivedCapacity(halls);

        return res.status(200).json({
            success: true,
            message: "Halls fetched successfully",
            data: enrichedHalls
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch halls",
            errors: []
        });
    }
};

const getHallsByCinema = async (req, res) => {
    try {
        const { cinemaId } = req.params;
        const { status } = req.query;

        if (!mongoose.Types.ObjectId.isValid(cinemaId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid cinema ID",
                errors: [
                    {
                        field: "cinemaId",
                        message: "Cinema ID must be a valid ObjectId"
                    }
                ]
            });
        }

        const cinema = await Cinema.findById(cinemaId);

        if (!cinema) {
            return res.status(404).json({
                success: false,
                message: "Cinema not found",
                errors: []
            });
        }

        const filter = { cinemaId };

        if (status !== undefined && status !== "" && status !== "all") {
            if (!Hall.STATUSES.includes(status)) {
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

        const halls = await Hall.find(filter).sort({ name: 1 });
        const enrichedHalls = await attachDerivedCapacity(halls);

        return res.status(200).json({
            success: true,
            message: "Cinema halls fetched successfully",
            data: enrichedHalls
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch halls for cinema",
            errors: []
        });
    }
};

const getHallById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid hall ID",
                errors: [
                    {
                        field: "id",
                        message: "Hall ID must be a valid ObjectId"
                    }
                ]
            });
        }

        const hall = await Hall.findById(id);

        if (!hall) {
            return res.status(404).json({
                success: false,
                message: "Hall not found",
                errors: []
            });
        }

        const enrichedHall = await attachDerivedCapacity(hall);

        return res.status(200).json({
            success: true,
            message: "Hall fetched successfully",
            data: enrichedHall
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch hall",
            errors: []
        });
    }
};

const createHall = async (req, res) => {
    try {
        const payload = pickAllowedFields(req.body, ALLOWED_HALL_FIELDS);

        if (!payload.cinemaId) {
            return res.status(400).json({
                success: false,
                message: "Validation failed",
                errors: [
                    {
                        field: "cinemaId",
                        message: "Parent cinemaId is required"
                    }
                ]
            });
        }

        const parentError = await validateActiveParentCinema(payload.cinemaId);
        if (parentError) {
            return res.status(parentError.status).json(parentError.body);
        }

        const hallDoc = new Hall(payload);
        await hallDoc.validate();

        const createdHall = await Hall.create(payload);

        return res.status(201).json({
            success: true,
            message: "Hall created successfully",
            data: createdHall
        });
    } catch (error) {
        if (error && error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Validation failed",
                errors: formatValidationErrors(error)
            });
        }

        if (error && error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A hall with this name already exists in this cinema",
                errors: [
                    {
                        field: "name",
                        message: "Hall name must be unique within the cinema"
                    }
                ]
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to create hall",
            errors: []
        });
    }
};

const updateHall = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid hall ID",
                errors: [
                    {
                        field: "id",
                        message: "Hall ID must be a valid ObjectId"
                    }
                ]
            });
        }

        const updates = pickAllowedFields(req.body, ALLOWED_HALL_FIELDS);
        const fieldsToUpdate = Object.keys(updates);

        if (fieldsToUpdate.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid fields provided for update",
                errors: [
                    {
                        field: "body",
                        message: "Provide at least one allowed hall field to update"
                    }
                ]
            });
        }

        if (updates.cinemaId !== undefined) {
            const parentError = await validateActiveParentCinema(updates.cinemaId);
            if (parentError) {
                return res.status(parentError.status).json(parentError.body);
            }
        }

        const validationDoc = new Hall(updates);
        await validationDoc.validate(fieldsToUpdate);

        const updatedHall = await Hall.findByIdAndUpdate(
            id,
            { $set: updates },
            { new: true, runValidators: true }
        );

        if (!updatedHall) {
            return res.status(404).json({
                success: false,
                message: "Hall not found",
                errors: []
            });
        }

        return res.status(200).json({
            success: true,
            message: "Hall updated successfully",
            data: updatedHall
        });
    } catch (error) {
        if (error && error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Validation failed",
                errors: formatValidationErrors(error)
            });
        }

        if (error && error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A hall with this name already exists in this cinema",
                errors: [
                    {
                        field: "name",
                        message: "Hall name must be unique within the cinema"
                    }
                ]
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to update hall",
            errors: []
        });
    }
};

const deactivateHall = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid hall ID",
                errors: [
                    {
                        field: "id",
                        message: "Hall ID must be a valid ObjectId"
                    }
                ]
            });
        }

        const existingHall = await Hall.findById(id);

        if (!existingHall) {
            return res.status(404).json({
                success: false,
                message: "Hall not found",
                errors: []
            });
        }

        if (existingHall.status === "inactive") {
            return res.status(200).json({
                success: true,
                message: "Hall is already inactive",
                data: existingHall
            });
        }

        const deactivatedHall = await Hall.findByIdAndUpdate(
            id,
            { $set: { status: "inactive" } },
            { new: true, runValidators: true }
        );

        return res.status(200).json({
            success: true,
            message: "Hall deactivated successfully",
            data: deactivatedHall
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to deactivate hall",
            errors: []
        });
    }
};

module.exports = {
    getHalls,
    getHallsByCinema,
    getHallById,
    createHall,
    updateHall,
    deactivateHall
};
