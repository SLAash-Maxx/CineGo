import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    extractUniqueGenres,
    extractUniqueLanguages,
    filterAndSortMovies,
    formatDuration,
    formatReleaseDate,
    getTitleInitials,
    getYouTubeEmbedUrl,
    INITIAL_MOVIE_FORM_VALUES,
    isValidHttpUrl,
    isYouTubeUrl,
    mapMovieToFormValues,
    parseGenres,
    pickRelatedMovies,
    toDateInputValue,
    validateMovieForm
} from "./movieUtils.js";

describe("Movie Utilities - Form Parsing & Validation", () => {
    it("parses, trims, and deduplicates comma-separated genres", () => {
        assert.deepEqual(
            parseGenres(" Action, Drama , Action, , Thriller "),
            ["Action", "Drama", "Thriller"]
        );
        assert.deepEqual(parseGenres(""), []);
    });

    it("formats ISO dates for HTML date inputs and handles invalid values", () => {
        assert.equal(toDateInputValue("2027-01-15T00:00:00.000Z"), "2027-01-15");
        assert.equal(toDateInputValue("not-a-date"), "");
        assert.equal(toDateInputValue(""), "");
    });

    it("maps movie records to form values and falls back to defaults", () => {
        assert.deepEqual(mapMovieToFormValues(null), INITIAL_MOVIE_FORM_VALUES);

        const mapped = mapMovieToFormValues({
            title: "Colombo Nights",
            description: "Midnight thriller",
            genre: ["Thriller", "Crime"],
            duration: 128,
            language: "Sinhala",
            releaseDate: "2026-11-20T00:00:00.000Z",
            posterUrl: "https://example.com/poster.jpg",
            trailerUrl: "https://youtu.be/dQw4w9WgXcQ",
            status: "now_showing"
        });

        assert.equal(mapped.genreText, "Thriller, Crime");
        assert.equal(mapped.duration, "128");
        assert.equal(mapped.releaseDate, "2026-11-20");
    });

    it("validates a complete movie form and produces a clean payload", () => {
        const { fieldErrors, payload } = validateMovieForm({
            title: "  Kandy Horizon  ",
            description: "  Historical drama in the hills. ",
            genreText: "Drama, History, Drama",
            duration: "142",
            language: " Sinhala ",
            releaseDate: "2027-01-15",
            posterUrl: "https://example.com/poster.jpg",
            trailerUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            status: "coming_soon"
        });

        assert.deepEqual(fieldErrors, {});
        assert.equal(payload.title, "Kandy Horizon");
        assert.equal(payload.description, "Historical drama in the hills.");
        assert.deepEqual(payload.genre, ["Drama", "History"]);
        assert.equal(payload.duration, 142);
        assert.equal(payload.language, "Sinhala");
    });

    it("returns field errors for missing required values", () => {
        const { fieldErrors } = validateMovieForm(INITIAL_MOVIE_FORM_VALUES);

        assert.ok(fieldErrors.title);
        assert.ok(fieldErrors.description);
        assert.ok(fieldErrors.genreText);
        assert.ok(fieldErrors.duration);
        assert.ok(fieldErrors.language);
        assert.ok(fieldErrors.releaseDate);
    });

    it("rejects out-of-range or decimal durations and unsafe URLs", () => {
        const { fieldErrors } = validateMovieForm({
            title: "Test Movie",
            description: "Test synopsis",
            genreText: "Action",
            duration: "120.5",
            language: "English",
            releaseDate: "2027-02-01",
            posterUrl: "javascript:alert(1)",
            trailerUrl: "ftp://example.com/video.mp4",
            status: "coming_soon"
        });

        assert.ok(fieldErrors.duration);
        assert.ok(fieldErrors.posterUrl);
        assert.ok(fieldErrors.trailerUrl);
    });

    it("rejects fields exceeding maximum character lengths", () => {
        const { fieldErrors } = validateMovieForm({
            title: "A".repeat(201),
            description: "B".repeat(2001),
            genreText: "Action",
            duration: "601",
            language: "C".repeat(101),
            releaseDate: "2027-02-01",
            posterUrl: "",
            trailerUrl: "",
            status: "coming_soon"
        });

        assert.ok(fieldErrors.title);
        assert.ok(fieldErrors.description);
        assert.ok(fieldErrors.duration);
        assert.ok(fieldErrors.language);
    });
});

describe("Movie Utilities - URLs, Trailers & Display Formatting", () => {
    it("validates http and https URLs properly", () => {
        assert.equal(isValidHttpUrl("https://example.com/poster.jpg"), true);
        assert.equal(isValidHttpUrl("http://example.com"), true);
        assert.equal(isValidHttpUrl("javascript:alert(1)"), false);
        assert.equal(isValidHttpUrl(""), false);
        assert.equal(isValidHttpUrl("", { allowEmpty: true }), true);
    });

    it("detects YouTube domains and generates embed URLs across link formats", () => {
        assert.equal(isYouTubeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), true);
        assert.equal(isYouTubeUrl("https://youtu.be/dQw4w9WgXcQ"), true);
        assert.equal(isYouTubeUrl("https://vimeo.com/123456"), false);

        assert.equal(
            getYouTubeEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
            "https://www.youtube.com/embed/dQw4w9WgXcQ"
        );
        assert.equal(
            getYouTubeEmbedUrl("https://youtu.be/dQw4w9WgXcQ?t=10"),
            "https://www.youtube.com/embed/dQw4w9WgXcQ"
        );
        assert.equal(
            getYouTubeEmbedUrl("https://m.youtube.com/shorts/dQw4w9WgXcQ"),
            "https://www.youtube.com/embed/dQw4w9WgXcQ"
        );
        assert.equal(
            getYouTubeEmbedUrl("https://www.youtube.com/embed/dQw4w9WgXcQ"),
            "https://www.youtube.com/embed/dQw4w9WgXcQ"
        );
        assert.equal(getYouTubeEmbedUrl("https://www.youtube.com/watch?v=short"), null);
        assert.equal(getYouTubeEmbedUrl("https://vimeo.com/123456"), null);
    });

    it("extracts title initials with CG fallback", () => {
        assert.equal(getTitleInitials("Colombo Nights"), "CN");
        assert.equal(getTitleInitials("Inception"), "I");
        assert.equal(getTitleInitials("   "), "CG");
    });

    it("formats release dates and returns fallback for invalid dates", () => {
        const formatted = formatReleaseDate("2027-01-15T00:00:00.000Z", {
            month: "long",
            fallback: "-"
        });
        assert.match(formatted, /2027/);
        assert.match(formatted, /January/);
        assert.equal(formatReleaseDate("invalid", { fallback: "-" }), "-");
        assert.equal(formatReleaseDate("", { fallback: "" }), "");
    });

    it("formats movie durations into hours and minutes with fallback", () => {
        assert.equal(formatDuration(138), "2h 18m");
        assert.equal(formatDuration(124), "2h 04m");
        assert.equal(formatDuration(120), "2h 00m");
        assert.equal(formatDuration(45), "45m");
        assert.equal(formatDuration(0), "-");
        assert.equal(formatDuration(null), "-");
    });
});

describe("Movie Utilities - Catalog Filtering, Sorting & Related Movies", () => {
    const sampleMovies = [
        {
            _id: "1",
            title: "Colombo Nights",
            genre: ["Thriller", "Crime"],
            language: "Sinhala",
            duration: 128,
            releaseDate: "2026-10-10",
            status: "now_showing"
        },
        {
            _id: "2",
            title: "Araliya",
            genre: ["Drama"],
            language: "Sinhala",
            duration: 110,
            releaseDate: "2026-12-01",
            status: "now_showing"
        },
        {
            _id: "3",
            title: "Solar Drift",
            genre: ["Sci-Fi", "Thriller"],
            language: "English",
            duration: 155,
            releaseDate: "2026-08-20",
            status: "coming_soon"
        },
        {
            _id: "4",
            title: "Archived Classic",
            genre: ["Thriller", "Crime"],
            language: "Sinhala",
            duration: 95,
            releaseDate: "2020-01-01",
            status: "inactive"
        }
    ];

    it("extracts sorted unique genres and languages while preserving prior values", () => {
        assert.deepEqual(extractUniqueGenres(sampleMovies, ["Comedy"]), [
            "Comedy",
            "Crime",
            "Drama",
            "Sci-Fi",
            "Thriller"
        ]);
        assert.deepEqual(extractUniqueLanguages(sampleMovies, ["Tamil"]), [
            "English",
            "Sinhala",
            "Tamil"
        ]);
    });

    it("filters movies by language case-insensitively without mutating input", () => {
        const originalIds = sampleMovies.map((m) => m._id);
        const result = filterAndSortMovies(sampleMovies, {
            language: "english",
            sortBy: "release_desc"
        });

        assert.equal(result.length, 1);
        assert.equal(result[0]._id, "3");
        assert.deepEqual(
            sampleMovies.map((m) => m._id),
            originalIds
        );
    });

    it("sorts movies by newest release, title, and duration", () => {
        assert.deepEqual(
            filterAndSortMovies(sampleMovies, { sortBy: "release_desc" }).map((m) => m._id),
            ["2", "1", "3", "4"]
        );
        assert.deepEqual(
            filterAndSortMovies(sampleMovies, { sortBy: "title_asc" }).map((m) => m._id),
            ["2", "4", "1", "3"]
        );
        assert.deepEqual(
            filterAndSortMovies(sampleMovies, { sortBy: "title_desc" }).map((m) => m._id),
            ["3", "1", "4", "2"]
        );
        assert.deepEqual(
            filterAndSortMovies(sampleMovies, { sortBy: "duration_asc" }).map((m) => m._id),
            ["4", "2", "1", "3"]
        );
        assert.deepEqual(
            filterAndSortMovies(sampleMovies, { sortBy: "duration_desc" }).map((m) => m._id),
            ["3", "1", "2", "4"]
        );
    });

    it("picks related movies excluding current and inactive records, ranked by genre overlap", () => {
        const related = pickRelatedMovies(sampleMovies[0], sampleMovies, 2);

        assert.equal(related.length, 2);
        assert.equal(related[0]._id, "3");
        assert.equal(related[1]._id, "2");
        assert.equal(
            related.some((m) => m._id === "1" || m._id === "4"),
            false
        );
    });
});

describe("Movie Utilities - Edge Cases & Boundary Validation", () => {
    it("handles non-string inputs safely in parseGenres and getTitleInitials", () => {
        assert.deepEqual(parseGenres(null), []);
        assert.deepEqual(parseGenres(undefined), []);
        assert.deepEqual(parseGenres(123), []);

        assert.equal(getTitleInitials(null), "CG");
        assert.equal(getTitleInitials(42), "CG");
        assert.equal(getTitleInitials("Avatar: Fire and Ash"), "AF");
    });

    it("handles whitespace, non-string values, and spoofed YouTube domains", () => {
        assert.equal(
            isValidHttpUrl("  https://image.tmdb.org/t/p/w500/poster.jpg  "),
            true
        );
        assert.equal(isValidHttpUrl(null), false);
        assert.equal(isValidHttpUrl(null, { allowEmpty: true }), true);

        assert.equal(
            isYouTubeUrl("https://m.youtube.com/watch?v=dQw4w9WgXcQ"),
            true
        );
        assert.equal(
            isYouTubeUrl("https://evil-youtube.com/watch?v=dQw4w9WgXcQ"),
            false
        );
        assert.equal(getYouTubeEmbedUrl("https://www.youtube.com/watch"), null);
        assert.equal(
            getYouTubeEmbedUrl("https://www.youtube.com/channel/UC1234567890"),
            null
        );
    });

    it("accepts exact upper/lower form boundary values and trims blank optional URLs", () => {
        const minValid = validateMovieForm({
            title: "A".repeat(200),
            description: "B".repeat(2000),
            genreText: "Sci-Fi",
            duration: "1",
            language: "C".repeat(100),
            releaseDate: "2027-05-01",
            posterUrl: "   ",
            trailerUrl: "   ",
            status: ""
        });

        assert.deepEqual(minValid.fieldErrors, {});
        assert.equal(minValid.payload.duration, 1);
        assert.equal(minValid.payload.posterUrl, "");
        assert.equal(minValid.payload.trailerUrl, "");
        assert.equal(minValid.payload.status, "coming_soon");

        const maxValid = validateMovieForm({
            title: "Epic Film",
            description: "Valid boundary duration.",
            genreText: "Drama",
            duration: "600",
            language: "English",
            releaseDate: "2027-05-01"
        });
        assert.deepEqual(maxValid.fieldErrors, {});
        assert.equal(maxValid.payload.duration, 600);

        const invalidDurations = validateMovieForm({
            title: "Zero Duration",
            description: "Invalid duration test",
            genreText: "Action",
            duration: "0",
            language: "English",
            releaseDate: "2027-05-01"
        });
        assert.ok(invalidDurations.fieldErrors.duration);
    });

    it("maps incomplete movie records safely including zero duration", () => {
        const mapped = mapMovieToFormValues({
            title: "Draft Movie",
            genre: "not-an-array",
            duration: 0
        });

        assert.equal(mapped.genreText, "");
        assert.equal(mapped.duration, "0");
        assert.equal(mapped.status, "coming_soon");
    });

    it("handles null or malformed inputs in genre, language, and catalog helpers", () => {
        assert.deepEqual(extractUniqueGenres(null, ["Action"]), ["Action"]);
        assert.deepEqual(
            extractUniqueGenres([{ genre: ["  Drama  ", "", null, 123] }], []),
            ["Drama"]
        );

        assert.deepEqual(extractUniqueLanguages(null, ["English"]), ["English"]);
        assert.deepEqual(
            extractUniqueLanguages(
                [{ language: "  " }, { language: "Tamil " }, { language: null }],
                []
            ),
            ["Tamil"]
        );

        assert.deepEqual(filterAndSortMovies(null), []);
        const withInvalidDates = filterAndSortMovies(
            [
                { _id: "invalid", releaseDate: "not-a-date", language: "Sinhala" },
                { _id: "valid", releaseDate: "2026-06-01", language: "Sinhala" }
            ],
            { language: "  SINHALA  ", sortBy: "unknown_sort" }
        );
        assert.deepEqual(
            withInvalidDates.map((m) => m._id),
            ["valid", "invalid"]
        );
    });

    it("ranks related movies case-insensitively with status bonus and handles invalid inputs", () => {
        assert.deepEqual(pickRelatedMovies(null, []), []);
        assert.deepEqual(pickRelatedMovies({ _id: "1" }, null), []);

        const current = { _id: "10", genre: ["sci-fi"], status: "now_showing" };
        const pool = [
            { _id: "11", genre: ["Sci-Fi"], status: "coming_soon" },
            { _id: "12", genre: ["Sci-Fi"], status: "now_showing" },
            { _id: "13", genre: ["Drama"], status: "now_showing" }
        ];

        assert.deepEqual(
            pickRelatedMovies(current, pool, 3).map((m) => m._id),
            ["12", "11", "13"]
        );
    });

    it("handles negative, non-numeric, and decimal durations in formatDuration", () => {
        assert.equal(formatDuration(-15), "-");
        assert.equal(formatDuration("abc"), "-");
        assert.equal(formatDuration(90.6), "1h 31m");
    });
});