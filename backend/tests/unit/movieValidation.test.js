const Movie = require("../../models/Movie");
const { validateMovieInput } = require("../../controllers/movieController");

describe("Movie Validation Unit Tests", () => {
    let expect;

    before(async () => {
        ({ expect } = await import("chai"));
    });

    it("accepts a valid movie payload", () => {
        const result = validateMovieInput({
            title: "Colombo Nights",
            description: "A thriller set in modern Colombo.",
            genre: ["Thriller", "Drama"],
            duration: 128,
            language: "Sinhala",
            releaseDate: "2026-12-20",
            posterUrl: "https://example.com/posters/colombo-nights.jpg",
            trailerUrl: "https://example.com/trailers/colombo-nights",
            status: "now_showing"
        });

        expect(result.errors).to.have.lengthOf(0);
        expect(result.data.title).to.equal("Colombo Nights");
        expect(result.data.duration).to.equal(128);
        expect(result.data.status).to.equal("now_showing");
    });

    it("rejects missing title and invalid duration", () => {
        const result = validateMovieInput({
            title: "   ",
            description: "Valid description",
            genre: ["Action"],
            duration: -10,
            language: "English",
            releaseDate: "2026-12-25"
        });

        expect(result.errors).to.include("Movie title is required");
        expect(result.errors).to.include("Duration must be a whole number between 1 and 600 minutes");
    });

    it("rejects invalid poster and trailer URLs", () => {
        const result = validateMovieInput({
            title: "Island Express",
            description: "Adventure across Sri Lanka.",
            genre: ["Adventure"],
            duration: 115,
            language: "English",
            releaseDate: "2027-01-10",
            posterUrl: "javascript:alert(1)",
            trailerUrl: "ftp://invalid.link/video"
        });

        expect(result.errors).to.include("Poster URL must be a valid http or https URL");
        expect(result.errors).to.include("Trailer URL must be a valid http or https URL");
    });

    it("validates Mongoose Movie schema constraints", () => {
        const invalidMovie = new Movie({
            title: "",
            description: "Missing fields test",
            genre: [],
            duration: 0,
            language: "English",
            releaseDate: "2026-12-20",
            status: "archived"
        });

        const validationError = invalidMovie.validateSync();
        expect(validationError).to.exist;
        expect(validationError.errors).to.have.property("title");
        expect(validationError.errors).to.have.property("duration");
        expect(validationError.errors).to.have.property("status");
    });
});