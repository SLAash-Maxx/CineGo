import api from "../../../services/api.js";

const objectIdPattern = /^[a-f0-9]{24}$/i;

export function normalizeLiveBooking(record) {
    const showtime = record?.showtimeId;
    const movie = showtime?.movieId;
    const hall = showtime?.hallId;
    const cinema = hall?.cinemaId;

    if (
        !record ||
        !objectIdPattern.test(record._id || "") ||
        typeof record.bookingReference !== "string" ||
        !record.bookingReference.trim() ||
        !["pending", "confirmed", "cancelled"]
            .includes(record.bookingStatus) ||
        !["pending", "paid", "failed", "refunded"]
            .includes(record.paymentStatus) ||
        !Number.isFinite(record.totalAmount) ||
        record.totalAmount < 0 ||
        !Number.isFinite(Date.parse(record.createdAt)) ||
        record.deletedAt != null
    ) {
        throw new Error("Invalid booking history record.");
    }

    if (
        !objectIdPattern.test(showtime?._id || "") ||
        !movie?.title ||
        !hall?.name ||
        !cinema?.name ||
        !Number.isFinite(Date.parse(showtime.startTime)) ||
        !Array.isArray(record.seatIds) ||
        record.seatIds.length === 0
    ) {
        throw new Error("Incomplete booking details.");
    }

    const selectedSeats = record.seatIds.map(seat => {
        if (
            !objectIdPattern.test(seat?._id || "") ||
            typeof seat.row !== "string" ||
            !seat.row.trim() ||
            !Number.isSafeInteger(seat.seatNumber) ||
            seat.seatNumber < 1
        ) {
            throw new Error("Invalid booking seat details.");
        }

        return {
            _id: seat._id,
            row: seat.row,
            seatNumber: seat.seatNumber,
            seatType: seat.seatType
        };
    });

    if (
        new Set(selectedSeats.map(seat =>
            seat._id.toLowerCase()
        )).size !== selectedSeats.length
    ) {
        throw new Error("Duplicate booking seats.");
    }

    return {
        _id: record._id,
        bookingId: record._id,
        bookingReference: record.bookingReference,

        simulated: false,
        paymentSimulated: true,

        bookingStatus: record.bookingStatus,
        paymentStatus: record.paymentStatus,

        userId: record.userId?._id,
        customerName: record.userId?.name,
        customerEmail: record.userId?.email,

        showtimeId: showtime._id,

        movie: {
            _id: movie._id,
            title: movie.title,
            duration: movie.duration,
            language: movie.language
        },

        cinema: {
            _id: cinema._id,
            name: cinema.name,
            location: cinema.location
        },

        hall: {
            _id: hall._id,
            name: hall.name,
            screenType: hall.screenType
        },

        startTime: showtime.startTime,
        selectedSeats,
        seatCount: selectedSeats.length,

        ticketPrice:
            record.totalAmount / selectedSeats.length,

        totalAmount: record.totalAmount,
        currency: "LKR",

        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        expiresAt: record.expiresAt ?? null,
        deletedAt: null,

        checkInStatus:
            record.checkInStatus || "not_checked_in",

        checkedInAt: record.checkedInAt ?? null
    };
}

export async function getLiveMyBookings(options = {}) {
    const response = await api.get(
        "/api/bookings/my",
        {
            signal: options.signal
        }
    );

    if (
        response.status !== 200 ||
        response.data?.success !== true ||
        !Array.isArray(response.data.data)
    ) {
        throw new Error("Invalid booking history response.");
    }

    const bookings = response.data.data.map(
        normalizeLiveBooking
    );

    if (
        new Set(bookings.map(booking =>
            booking._id.toLowerCase()
        )).size !== bookings.length
    ) {
        throw new Error("Duplicate booking records.");
    }

    return bookings.sort(
        (a, b) =>
            Date.parse(b.createdAt) -
            Date.parse(a.createdAt)
    );
}

export async function cancelLiveBooking(bookingId) {
    if (
        typeof bookingId !== "string" ||
        !objectIdPattern.test(bookingId)
    ) {
        throw new Error("Invalid booking ID.");
    }

    const normalizedId = bookingId.toLowerCase();

    const response = await api.patch(
        `/api/bookings/${normalizedId}/cancel`,
        {}
    );

    const booking = response.data?.data;

    if (
        response.status !== 200 ||
        response.data?.success !== true ||
        typeof booking?._id !== "string" ||
        booking._id.toLowerCase() !== normalizedId ||
        booking.bookingStatus !== "cancelled" ||
        !["pending", "failed", "refunded"].includes(
            booking.paymentStatus
        ) ||
        booking.expiresAt !== null ||
        booking.deletedAt != null
    ) {
        throw new Error(
            "Unable to verify booking cancellation."
        );
    }

    return booking;
}

export async function getLiveAdminBookings(options = {}) {
    const response = await api.get("/api/bookings", {
        signal: options.signal
    });

    if (
        response.status !== 200 ||
        response.data?.success !== true ||
        !Array.isArray(response.data.data)
    ) {
        throw new Error("Invalid admin booking history response.");
    }

    const bookings = response.data.data.map(normalizeLiveBooking);

    const bookingIds = new Set(
        bookings.map(booking => booking._id.toLowerCase())
    );

    if (bookingIds.size !== bookings.length) {
        throw new Error("Duplicate booking records.");
    }

    return bookings.sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
}

export async function confirmLiveAdminBooking(bookingId) {
    if (
        typeof bookingId !== "string" ||
        !objectIdPattern.test(bookingId)
    ) {
        throw new Error("Invalid booking ID.");
    }

    const normalizedId = bookingId.toLowerCase();

    const response = await api.put(
        `/api/bookings/${normalizedId}`,
        {
            bookingStatus: "confirmed",
            paymentStatus: "paid"
        }
    );

    const booking = response.data?.data;

    if (
        response.status !== 200 ||
        response.data?.success !== true ||
        typeof booking?._id !== "string" ||
        booking._id.toLowerCase() !== normalizedId ||
        booking.bookingStatus !== "confirmed" ||
        booking.paymentStatus !== "paid" ||
        booking.expiresAt !== null ||
        booking.deletedAt != null
    ) {
        throw new Error(
            "Unable to verify booking confirmation."
        );
    }

    return booking;
}

export async function cancelLiveAdminBooking(bookingId) {
    return cancelLiveBooking(bookingId);
}

export async function deleteLiveAdminBooking(bookingId) {
    if (
        typeof bookingId !== "string" ||
        !objectIdPattern.test(bookingId)
    ) {
        throw new Error("Invalid booking ID.");
    }

    const normalizedId = bookingId.toLowerCase();

    const response = await api.delete(
        `/api/bookings/${normalizedId}`
    );

    const booking = response.data?.data;

    if (
        response.status !== 200 ||
        response.data?.success !== true ||
        typeof booking?._id !== "string" ||
        booking._id.toLowerCase() !== normalizedId ||
        booking.bookingStatus !== "cancelled" ||
        !["pending", "failed", "refunded"].includes(
            booking.paymentStatus
        ) ||
        typeof booking.deletedAt !== "string" ||
        !Number.isFinite(Date.parse(booking.deletedAt))
    ) {
        throw new Error(
            "Unable to verify booking deletion."
        );
    }

    return booking;
}