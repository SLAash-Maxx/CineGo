const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Movie = require("../models/Movie");
const SAMPLE_MOVIES = require("./movieSamples.json");

const seedMovies = async () => {
    for (const movie of SAMPLE_MOVIES) {
        const { _id, ...movieFields } = movie;
        await Movie.updateOne(
            { _id },
            {
                $set: {
                    ...movieFields,
                    releaseDate: new Date(movie.releaseDate)
                }
            },
            {
                upsert: true,
                runValidators: true,
                setDefaultsOnInsert: true
            }
        );
    }

    return {
        moviesCount: SAMPLE_MOVIES.length
    };
};

if (require.main === module) {
    (async () => {
        try {
            await connectDB();
            const result = await seedMovies();
            console.log(
                `Seeded ${result.moviesCount} movies (idempotent upsert).`
            );
        } catch (error) {
            console.error("Failed to seed movies:", error.message);
            process.exitCode = 1;
        } finally {
            await mongoose.connection.close();
        }
    })();
}

module.exports = {
    SAMPLE_MOVIES,
    seedMovies
};