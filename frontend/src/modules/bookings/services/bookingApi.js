import { validateCheckoutData } from "../utils/checkoutValidation";
import { fetchCheckoutSeats } from "./checkoutSeatService.js";
import { validateCheckoutSelection } from "../utils/checkoutSelection.js";
import { fetchCheckoutShowtime } from "./checkoutShowtimeService.js";
import { combineCheckoutData } from "../utils/checkoutData.js";
import api from "../../../services/api.js";

export async function getCheckoutData(selection, options = {}) {
    if (
        selection == null &&
        import.meta.env.DEV &&
        import.meta.env.VITE_BOOKING_MOCK === "true"
    ) {
        const { mockBookingData } = await import(
            "../mocks/bookingMockData"
        );
        return validateCheckoutData({
            ...mockBookingData,
            simulated: true
        });
    }

    const validatedSelection =
        validateCheckoutSelection(selection);

    const [showtime, seats] = await Promise.all([
        fetchCheckoutShowtime(
            validatedSelection.showtimeId,
            options
        ),
        fetchCheckoutSeats(validatedSelection, options)
    ]);

    return combineCheckoutData(showtime, seats);
}

export async function createLiveBooking(selection, options = {}) {
    const validatedSelection =
        validateCheckoutSelection(selection);

    const response = await api.post(
        "/api/bookings",
        {
            showtimeId: validatedSelection.showtimeId,
            seatIds: validatedSelection.seatIds
        },
        {
            signal: options.signal
        }
    );

    const result = response.data;
    const booking = result?.data;

    if (
        response.status !== 201 ||
        result?.success !== true ||
        !booking ||
        typeof booking._id !== "string" ||
        !/^[a-f0-9]{24}$/i.test(booking._id) ||
        typeof booking.bookingReference !== "string" ||
        !booking.bookingReference.trim() ||
        booking.bookingStatus !== "pending" ||
        booking.paymentStatus !== "pending" ||
        !Number.isFinite(booking.totalAmount) ||
        booking.totalAmount < 0
    ) {
        throw new Error("Invalid booking creation response.");
    }

    if (
        typeof booking.showtimeId !== "string" ||
        booking.showtimeId.toLowerCase() !==
            validatedSelection.showtimeId
    ) {
        throw new Error(
            "Booking response contains a mismatched showtime."
        );
    }

    if (
        !Array.isArray(booking.seatIds) ||
        booking.seatIds.length !==
            validatedSelection.seatIds.length
    ) {
        throw new Error(
            "Booking response contains invalid seat details."
        );
    }

    const returnedSeatIds = Array.from(
        booking.seatIds,
        (seatId) =>
            typeof seatId === "string"
                ? seatId.toLowerCase()
                : null
    );

    const expectedSeatIds = new Set(
        validatedSelection.seatIds
    );

    if (
        new Set(returnedSeatIds).size !== returnedSeatIds.length ||
        returnedSeatIds.some(
            (seatId) => !expectedSeatIds.has(seatId)
        )
    ) {
        throw new Error(
            "Booking response contains mismatched seats."
        );
    }

    return booking;
}

export async function processLivePayment(
    pendingBooking,
    options = {}
) {
    if (
        !pendingBooking ||
        typeof pendingBooking._id !== "string" ||
        !/^[a-f0-9]{24}$/i.test(pendingBooking._id) ||
        pendingBooking.bookingStatus !== "pending" ||
        pendingBooking.paymentStatus !== "pending" ||
        typeof pendingBooking.bookingReference !== "string" ||
        !pendingBooking.bookingReference.trim() ||
        !Number.isFinite(pendingBooking.totalAmount) ||
        pendingBooking.totalAmount < 0
    ) {
        throw new Error("Invalid pending booking.");
    }

    const selection = validateCheckoutSelection({
        showtimeId: pendingBooking.showtimeId,
        seatIds: pendingBooking.seatIds
    });

    const bookingId = pendingBooking._id.toLowerCase();

    const response = await api.post(
        `/api/bookings/${bookingId}/payment`,
        {},
        {
            signal: options.signal
        }
    );

    const result = response.data;
    const paidBooking = result?.data;

    if (
        response.status !== 200 ||
        result?.success !== true ||
        !paidBooking ||
        typeof paidBooking._id !== "string" ||
        paidBooking._id.toLowerCase() !== bookingId ||
        paidBooking.bookingReference !==
            pendingBooking.bookingReference ||
        paidBooking.bookingStatus !== "confirmed" ||
        paidBooking.paymentStatus !== "paid" ||
        !Number.isFinite(paidBooking.totalAmount) ||
        paidBooking.totalAmount !== pendingBooking.totalAmount ||
        paidBooking.expiresAt !== null
    ) {
        throw new Error("Invalid payment confirmation response.");
    }

    const paidSelection = validateCheckoutSelection({
        showtimeId: paidBooking.showtimeId,
        seatIds: paidBooking.seatIds
    });

    if (
        paidSelection.showtimeId !== selection.showtimeId ||
        paidSelection.seatIds.length !== selection.seatIds.length
    ) {
        throw new Error(
            "Payment response contains mismatched booking details."
        );
    }

    const expectedSeats = new Set(selection.seatIds);

    if (
        paidSelection.seatIds.some(
            (seatId) => !expectedSeats.has(seatId)
        )
    ) {
        throw new Error(
            "Payment response contains mismatched seats."
        );
    }

    return paidBooking;
}

export async function recoverLivePayment(
    pendingBooking,
    options = {}
) {
    if (
        !pendingBooking ||
        typeof pendingBooking._id !== "string" ||
        !/^[a-f0-9]{24}$/i.test(pendingBooking._id) ||
        typeof pendingBooking.bookingReference !== "string" ||
        !pendingBooking.bookingReference.trim() ||
        !Number.isFinite(pendingBooking.totalAmount) ||
        pendingBooking.totalAmount < 0
    ) {
        throw new Error("Invalid booking for payment verification.");
    }

    const expectedSelection = validateCheckoutSelection({
        showtimeId: pendingBooking.showtimeId,
        seatIds: pendingBooking.seatIds
    });

    const bookingId = pendingBooking._id.toLowerCase();

    const response = await api.get(
        `/api/bookings/${bookingId}`,
        {
            signal: options.signal
        }
    );

    const result = response.data;
    const booking = result?.data;

    if (
        response.status !== 200 ||
        result?.success !== true ||
        !booking ||
        typeof booking._id !== "string" ||
        booking._id.toLowerCase() !== bookingId ||
        booking.bookingReference !==
            pendingBooking.bookingReference ||
        booking.totalAmount !== pendingBooking.totalAmount ||
        booking.deletedAt != null
    ) {
        throw new Error("Invalid booking verification response.");
    }

    const returnedSelection = validateCheckoutSelection({
        showtimeId: booking.showtimeId,
        seatIds: booking.seatIds
    });

    const expectedSeats = new Set(
        expectedSelection.seatIds
    );

    if (
        returnedSelection.showtimeId !==
            expectedSelection.showtimeId ||
        returnedSelection.seatIds.length !==
            expectedSelection.seatIds.length ||
        returnedSelection.seatIds.some(
            (seatId) => !expectedSeats.has(seatId)
        )
    ) {
        throw new Error("Booking verification details do not match.");
    }

    if (
        booking.bookingStatus === "confirmed" &&
        booking.paymentStatus === "paid" &&
        booking.expiresAt === null
    ) {
        return {
            outcome: "confirmed",
            booking
        };
    }

    if (
        booking.bookingStatus === "pending" &&
        booking.paymentStatus === "pending"
    ) {
        const expiresAt = Date.parse(booking.expiresAt);

        if (!Number.isFinite(expiresAt)) {
            throw new Error("Invalid booking expiry.");
        }

        return {
            outcome:
                expiresAt > Date.now()
                    ? "pending"
                    : "expired",
            booking
        };
    }

    if (booking.bookingStatus === "cancelled") {
        return {
            outcome: "cancelled",
            booking
        };
    }

    throw new Error("Unexpected booking payment status.");
}

export async function getLiveBookingTicket(
    paidBooking,
    checkout,
    options = {}
) {
    if (
        !paidBooking ||
        typeof paidBooking._id !== "string" ||
        !/^[a-f0-9]{24}$/i.test(paidBooking._id) ||
        paidBooking.bookingStatus !== "confirmed" ||
        paidBooking.paymentStatus !== "paid" ||
        typeof paidBooking.bookingReference !== "string" ||
        !paidBooking.bookingReference.trim() ||
        !Number.isFinite(paidBooking.totalAmount) ||
        paidBooking.totalAmount < 0
    ) {
        throw new Error("A confirmed paid booking is required.");
    }

    validateCheckoutData(checkout);

    if (checkout.simulated !== false) {
        throw new Error("Live checkout details are required.");
    }

    const expectedSelection = validateCheckoutSelection({
        showtimeId: checkout.showtimeId,
        seatIds: checkout.selectedSeats.map(
            seat => seat._id
        )
    });

    const paidSelection = validateCheckoutSelection({
        showtimeId: paidBooking.showtimeId,
        seatIds: paidBooking.seatIds
    });

    const expectedIds = new Set(
        expectedSelection.seatIds
    );

    if (
        paidSelection.showtimeId !==
            expectedSelection.showtimeId ||
        paidSelection.seatIds.length !==
            expectedSelection.seatIds.length ||
        paidSelection.seatIds.some(
            id => !expectedIds.has(id)
        )
    ) {
        throw new Error("Ticket booking selection does not match.");
    }

    const bookingId = paidBooking._id.toLowerCase();

    const response = await api.get(
        `/api/bookings/${bookingId}/ticket`,
        { signal: options.signal }
    );

    const result = response.data;
    const ticket = result?.data;

    if (
        response.status !== 200 ||
        result?.success !== true ||
        !ticket ||
        typeof ticket.bookingId !== "string" ||
        ticket.bookingId.toLowerCase() !== bookingId ||
        ticket.bookingReference !==
            paidBooking.bookingReference ||
        ticket.bookingStatus !== "confirmed" ||
        ticket.paymentStatus !== "paid" ||
        ticket.totalAmount !== paidBooking.totalAmount ||
        ticket.currency !== "LKR" ||
        typeof ticket.qrToken !== "string" ||
        !ticket.qrToken.trim()
    ) {
        throw new Error("Invalid live ticket response.");
    }

    const expectedSeats = checkout.selectedSeats.map(
        seat => `${seat.row}${seat.seatNumber}`
    );

    const expectedSeatLabels = new Set(expectedSeats);

    if (
        !Array.isArray(ticket.seats) ||
        ticket.seats.length !== expectedSeats.length ||
        new Set(ticket.seats).size !== expectedSeats.length ||
        Array.from(ticket.seats).some(
            seat => !expectedSeatLabels.has(seat)
        )
    ) {
        throw new Error("Ticket seats do not match booking.");
    }

    if (
        ticket.movieTitle !== checkout.movie.title ||
        ticket.cinemaName !== checkout.cinema.name ||
        ticket.hallName !== checkout.hall.name ||
        !Number.isFinite(Date.parse(ticket.startTime)) ||
        Date.parse(ticket.startTime) !==
            Date.parse(checkout.startTime)
    ) {
        throw new Error("Ticket showtime details do not match.");
    }

    return {
        bookingId,
        bookingReference: ticket.bookingReference,
        simulated: false,
        paymentSimulated: true,
        bookingStatus: ticket.bookingStatus,
        paymentStatus: ticket.paymentStatus,

        qrToken: ticket.qrToken,
        checkInStatus: ticket.checkInStatus,
        checkedInAt: ticket.checkedInAt,

        showtimeId: checkout.showtimeId,
        movie: checkout.movie,
        cinema: checkout.cinema,
        hall: checkout.hall,
        startTime: ticket.startTime,

        selectedSeats: checkout.selectedSeats,
        seatCount: checkout.selectedSeats.length,
        ticketPrice:
            ticket.totalAmount /
            checkout.selectedSeats.length,

        totalAmount: ticket.totalAmount,
        currency: ticket.currency
    };
}