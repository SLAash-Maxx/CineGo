const mongoose = require("mongoose");
const Seat = require("../models/Seat");

const toPlainHall = (hall) =>
    hall && typeof hall.toObject === "function" ? hall.toObject() : { ...hall };

const getSeatCapacityMap = async (hallIds = []) => {
    const capacityMap = new Map();

    if (!Array.isArray(hallIds) || hallIds.length === 0) {
        return capacityMap;
    }

    const uniqueValidIds = [
        ...new Set(
            hallIds
                .map((id) => (id ? String(id) : ""))
                .filter((id) => mongoose.Types.ObjectId.isValid(id))
        )
    ];

    if (uniqueValidIds.length === 0) {
        return capacityMap;
    }

    const isCustomAggregate = Seat.aggregate !== mongoose.Model.aggregate;
    if (!isCustomAggregate && mongoose.connection.readyState !== 1) {
        return capacityMap;
    }

    const objectIds = uniqueValidIds.map((id) => new mongoose.Types.ObjectId(id));

    const results = await Seat.aggregate([
        {
            $match: {
                hallId: { $in: objectIds },
                status: "active"
            }
        },
        {
            $group: {
                _id: "$hallId",
                count: { $sum: 1 }
            }
        }
    ]);

    for (const entry of results) {
        if (entry && entry._id !== undefined) {
            capacityMap.set(String(entry._id), Number(entry.count) || 0);
        }
    }

    return capacityMap;
};

const attachDerivedCapacity = async (hallsInput) => {
    if (!hallsInput) {
        return hallsInput;
    }

    const isArray = Array.isArray(hallsInput);
    const list = isArray ? hallsInput : [hallsInput];
    const hallIds = list.map((hall) => hall?._id).filter(Boolean);
    const capacityMap = await getSeatCapacityMap(hallIds);

    const enriched = list.map((hall) => {
        const plain = toPlainHall(hall);
        const id = plain._id ? String(plain._id) : "";
        return {
            ...plain,
            capacity: capacityMap.get(id) ?? 0
        };
    });

    return isArray ? enriched : enriched[0];
};

module.exports = {
    getSeatCapacityMap,
    attachDerivedCapacity
};
