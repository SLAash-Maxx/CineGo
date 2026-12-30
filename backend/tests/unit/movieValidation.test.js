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

    it("deduplicates genres case-insensitively and trims values", () => {
        const result = validateMovieInput({
            title: "  Colombo Nights  ",
            description: "  Midnight thriller  ",
            genre: [" Action ", "action", "Drama", "DRAMA"],
            duration: "120",
            language: " Sinhala ",
            releaseDate: "2026-12-20"
        });

        expect(result.errors).to.have.lengthOf(0);
        expect(result.data.title).to.equal("Colombo Nights");
        expect(result.data.genre).to.deep.equal(["Action", "Drama"]);
        expect(result.data.duration).to.equal(120);
        expect(result.data.status).to.equal("coming_soon");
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

    it("rejects boolean or decimal duration, boolean releaseDate, and over-length fields", () => {
        const result = validateMovieInput({
            title: "A".repeat(201),
            description: "B".repeat(2001),
            genre: ["Action", ""],
            duration: 120.5,
            language: "C".repeat(101),
            releaseDate: true
        });

        expect(result.errors).to.include("Movie title cannot exceed 200 characters");
        expect(result.errors).to.include("Movie description cannot exceed 2000 characters");
        expect(result.errors).to.include("Each genre must be a valid non-empty string");
        expect(result.errors).to.include("Duration must be a whole number between 1 and 600 minutes");
        expect(result.errors).to.include("Language cannot exceed 100 characters");
        expect(result.errors).to.include("Release date must be a valid date");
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

    it("rejects non-string poster and trailer URLs", () => {
        const result = validateMovieInput({
            title: "Island Express",
            description: "Adventure across Sri Lanka.",
            genre: ["Adventure"],
            duration: 115,
            language: "English",
            releaseDate: "2027-01-10",
            posterUrl: 12345,
            trailerUrl: { url: "https://example.com" }
        });

        expect(result.errors).to.include("Poster URL must be a string");
        expect(result.errors).to.include("Trailer URL must be a string");
    });

    it("validates only provided fields in partial update mode", () => {
        const result = validateMovieInput(
            { duration: 145, posterUrl: "" },
            { isPartial: true }
        );

        expect(result.errors).to.have.lengthOf(0);
        expect(result.data).to.deep.equal({
            duration: 145,
            posterUrl: ""
        });
    });

    it("validates Mongoose Movie schema constraints", async () => {
        const invalidMovie = new Movie({
            title: "",
            description: "Missing fields test",
            genre: [],
            duration: 0,
            language: "English",
            releaseDate: "2026-12-20",
            status: "archived"
        });

        let validationError = null;
        try {
            await invalidMovie.validate();
        } catch (err) {
            validationError = err;
        }

        expect(validationError).to.exist;
        expect(validationError.errors).to.have.property("title");
        expect(validationError.errors).to.have.property("duration");
        expect(validationError.errors).to.have.property("status");
    });
});