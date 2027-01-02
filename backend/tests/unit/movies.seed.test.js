const mongoose = require("mongoose");
const Movie = require("../../models/Movie");
const {
    SAMPLE_MOVIES,
    seedMovies
} = require("../../seeds/moviesSeed");

describe("Movie Seed Data & Script Contract Tests", function () {
    let expect;

    before(async function () {
        ({ expect } = await import("chai"));
    });

    it("should provide at least 7 sample movies with valid unique ObjectIds", function () {
        expect(SAMPLE_MOVIES).to.be.an("array");
        expect(SAMPLE_MOVIES.length).to.be.at.least(7);

        const movieIds = SAMPLE_MOVIES.map((movie) => movie._id);

        movieIds.forEach((id) => {
            expect(mongoose.Types.ObjectId.isValid(id)).to.equal(true);
        });

        expect(new Set(movieIds).size).to.equal(movieIds.length);
    });

    it("should validate every sample movie against the Movie Mongoose schema", async function () {
        for (const movieData of SAMPLE_MOVIES) {
            const movieDoc = new Movie({
                ...movieData,
                releaseDate: new Date(movieData.releaseDate)
            });
            await movieDoc.validate();
        }
    });

    it("should use valid HTTPS poster and trailer URLs without placeholders", function () {
        for (const movie of SAMPLE_MOVIES) {
            const poster = new URL(movie.posterUrl);
            const trailer = new URL(movie.trailerUrl);

            expect(poster.protocol).to.equal("https:");
            expect(trailer.protocol).to.equal("https:");
            expect(movie.posterUrl).to.not.include("placehold.co");
        }
    });

    it("should include unique titles covering both now_showing and coming_soon statuses", function () {
        const titles = SAMPLE_MOVIES.map((movie) => movie.title.trim().toLowerCase());
        const statuses = new Set(SAMPLE_MOVIES.map((movie) => movie.status));

        expect(new Set(titles).size).to.equal(SAMPLE_MOVIES.length);
        expect(statuses.has("now_showing")).to.equal(true);
        expect(statuses.has("coming_soon")).to.equal(true);
    });

    it("should run idempotent validated upserts for every sample movie in seedMovies", async function () {
        const originalUpdateOne = Movie.updateOne;
        const recordedCalls = [];

        Movie.updateOne = async (filter, update, options) => {
            recordedCalls.push({ filter, update, options });
            return { acknowledged: true };
        };

        try {
            const result = await seedMovies();

            expect(result).to.deep.equal({
                moviesCount: SAMPLE_MOVIES.length
            });
            expect(recordedCalls).to.have.lengthOf(SAMPLE_MOVIES.length);

            recordedCalls.forEach((call, index) => {
                const expectedMovie = SAMPLE_MOVIES[index];
                expect(call.filter).to.deep.equal({ _id: expectedMovie._id });
                expect(call.update.$set.title).to.equal(expectedMovie.title);
                expect(call.update.$set.releaseDate).to.be.instanceOf(Date);
                expect(call.options).to.deep.equal({
                    upsert: true,
                    runValidators: true,
                    setDefaultsOnInsert: true
                });
            });
        } finally {
            Movie.updateOne = originalUpdateOne;
        }
    });
});