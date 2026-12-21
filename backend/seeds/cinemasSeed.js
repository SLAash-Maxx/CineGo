require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Cinema = require("../models/Cinema");
const Hall = require("../models/Hall");

const SAMPLE_CINEMAS = [
    {
        _id: "65f100000000000000000101",
        name: "CineGo Colombo Central",
        location: "Colombo",
        address: "120 Lotus Tower Avenue, Colombo 02",
        contactNumber: "+94 11 555 0101",
        status: "active"
    },
    {
        _id: "65f100000000000000000102",
        name: "CineGo Kandy Hills",
        location: "Kandy",
        address: "42 Peradeniya Lake Road, Kandy",
        contactNumber: "+94 81 555 0102",
        status: "active"
    },
    {
        _id: "65f100000000000000000103",
        name: "CineGo Galle Fort",
        location: "Galle",
        address: "18 Lighthouse Promenade, Galle",
        contactNumber: "+94 91 555 0103",
        status: "active"
    }
];

const SAMPLE_HALLS = [
    {
        _id: "65f200000000000000000201",
        cinemaId: "65f100000000000000000101",
        name: "Hall 1",
        screenType: "IMAX",
        status: "active"
    },
    {
        _id: "65f200000000000000000202",
        cinemaId: "65f100000000000000000101",
        name: "Hall 2",
        screenType: "Dolby Atmos",
        status: "active"
    },
    {
        _id: "65f200000000000000000203",
        cinemaId: "65f100000000000000000102",
        name: "Hall 1",
        screenType: "3D",
        status: "active"
    },
    {
        _id: "65f200000000000000000204",
        cinemaId: "65f100000000000000000102",
        name: "Gold Lounge",
        screenType: "VIP",
        status: "active"
    },
    {
        _id: "65f200000000000000000205",
        cinemaId: "65f100000000000000000103",
        name: "Hall 1",
        screenType: "2D",
        status: "active"
    }
];

const seedCinemasAndHalls = async () => {
    for (const cinema of SAMPLE_CINEMAS) {
        await Cinema.updateOne(
            { _id: cinema._id },
            { $setOnInsert: cinema },
            { upsert: true }
        );
    }

    for (const hall of SAMPLE_HALLS) {
        await Hall.updateOne(
            { _id: hall._id },
            { $setOnInsert: hall },
            { upsert: true }
        );
    }

    return {
        cinemasCount: SAMPLE_CINEMAS.length,
        hallsCount: SAMPLE_HALLS.length
    };
};

if (require.main === module) {
    (async () => {
        try {
            await connectDB();
            const result = await seedCinemasAndHalls();
            console.log(
                `Seeded ${result.cinemasCount} cinemas and ${result.hallsCount} halls (idempotent upsert).`
            );
        } catch (error) {
            console.error("Failed to seed cinemas and halls:", error.message);
            process.exitCode = 1;
        } finally {
            await mongoose.connection.close();
        }
    })();
}

module.exports = {
    SAMPLE_CINEMAS,
    SAMPLE_HALLS,
    seedCinemasAndHalls
};
