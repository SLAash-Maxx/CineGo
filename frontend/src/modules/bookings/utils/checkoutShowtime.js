import { isValidObjectId } from "../../seats/utils/seatSelection.js";

function isNonEmptyString(value) {
    return typeof value === "string" &&
        value.trim().length > 0;
}

export function resolveCheckoutShowtime(
    showtimeId,
    response,
    now = Date.now()
) {
    if (!isValidObjectId(showtimeId)) {
        throw new Error("Invalid showtime ID.");
    }

    const record = response?.data;

    if (response?.success !== true || !record) {
        throw new Error("Invalid showtime response.");
    }

    if (
        !isValidObjectId(record._id) ||
        record._id.toLowerCase() !== showtimeId.toLowerCase()
    ) {
        throw new Error("Showtime ID mismatch.");
    }

    const startTime = Date.parse(record.startTime);

    if (
        !isNonEmptyString(record.startTime) ||
        !Number.isFinite(startTime) ||
        !Number.isFinite(now)
    ) {
        throw new Error("Invalid showtime date.");
    }

    if (
        record.status !== "scheduled" ||
        startTime <= now
    ) {
        throw new Error(
            "This showtime is no longer available."
        );
    }

    if (
        !Number.isFinite(record.ticketPrice) ||
        record.ticketPrice < 0
    ) {
        throw new Error("Invalid ticket price.");
    }

    const movie = record.movieId;
    const hall = record.hallId;
    const cinema = hall?.cinemaId;

    if (
        !isValidObjectId(movie?._id) ||
        !isNonEmptyString(movie.title) ||
        !isNonEmptyString(movie.language) ||
        !Number.isFinite(movie.duration) ||
        movie.duration <= 0
    ) {
        throw new Error("Invalid movie details.");
    }

    if (movie.status === "inactive") {
        throw new Error("This movie is unavailable.");
    }

    if (
        !isValidObjectId(hall?._id) ||
        !isNonEmptyString(hall.name) ||
        !isNonEmptyString(hall.screenType)
    ) {
        throw new Error("Invalid cinema hall details.");
    }

    if (
        !isValidObjectId(cinema?._id) ||
        !isNonEmptyString(cinema.name)
    ) {
        throw new Error("Invalid cinema details.");
    }

    return {
        showtimeId: record._id.toLowerCase(),

        movie: {
            _id: movie._id.toLowerCase(),
            title: movie.title,
            language: movie.language,
            duration: movie.duration,
            posterUrl: movie.posterUrl
        },

        hall: {
            _id: hall._id.toLowerCase(),
            name: hall.name,
            screenType: hall.screenType
        },

        cinema: {
            _id: cinema._id.toLowerCase(),
            name: cinema.name,
            location: cinema.location,
            address: cinema.address
        },

        startTime: record.startTime,
        ticketPrice: record.ticketPrice,
        simulated: false
    };
}