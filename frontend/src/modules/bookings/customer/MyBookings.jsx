import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
    Ticket,
    CalendarDays,
    MapPin,
    Armchair,
    Clock,
    X,
    AlertCircle,
    LoaderCircle
} from "lucide-react";

import DigitalTicket from "../components/DigitalTicket";
import api from "../../../services/api";

import {
    getMyBookings,
    cancelBooking
} from "../services/bookingHistoryService";

import {
    canCancelBooking
} from "../utils/bookingCancellation";

import "./MyBookings.css";

function MyBookings() {

    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [selectedTicket, setSelectedTicket] =
        useState(null);

    const [selectedBooking, setSelectedBooking] =
        useState(null);

    const [cancelling, setCancelling] =
        useState(false);

    const [cancelError, setCancelError] =
        useState("");

    useEffect(() => {

        let active = true;

        async function loadBookings() {
            try {
                const data = await getMyBookings();

                if (active) {
                    setBookings(data);
                }
            } catch (err) {
                if (active) {
                    setError(
                        err.message ||
                        "Unable to load bookings."
                    );
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        loadBookings();

        return () => {
            active = false;
        };

    }, []);

    const formatCurrency = (amount) =>
        new Intl.NumberFormat("en-LK", {
            style: "currency",
            currency: "LKR"
        }).format(amount);

    const formatDate = (date) =>
        new Intl.DateTimeFormat("en-LK", {
            dateStyle: "medium",
            timeZone: "Asia/Colombo"
        }).format(new Date(date));

    const formatTime = (date) =>
        new Intl.DateTimeFormat("en-LK", {
            timeStyle: "short",
            timeZone: "Asia/Colombo"
        }).format(new Date(date));

    function openCancellation(booking) {
        setCancelError("");
        setSuccess("");
        setSelectedBooking(booking);
    }

    async function handleOpenTicket(booking) {
        const baseTicket = {
            ...booking,
            qrToken: booking.qrToken || null,
            checkInStatus: booking.checkInStatus || "not_checked_in",
            checkedInAt: booking.checkedInAt || null
        };

        setSelectedTicket(baseTicket);

        if (booking.simulated || !booking._id) {
            return;
        }

        try {
            const response = await api.get(
                `/api/bookings/${encodeURIComponent(booking._id)}/ticket`
            );
            const payload = response.data?.data || response.data;
            if (payload && typeof payload === "object") {
                setSelectedTicket((current) => {
                    if (!current || current._id !== booking._id) {
                        return current;
                    }
                    return {
                        ...current,
                        qrToken: payload.qrToken ?? current.qrToken,
                        checkInStatus: payload.checkInStatus ?? current.checkInStatus,
                        checkedInAt: payload.checkedInAt ?? current.checkedInAt
                    };
                });
            }
        } catch {
            // Fall back cleanly to the local booking ticket payload
        }
    }

    async function handleCancellation() {

        if (!selectedBooking || cancelling) {
            return;
        }

        setCancelling(true);
        setCancelError("");

        try {

            const updatedBooking =
                await cancelBooking(
                    selectedBooking._id
                );

            setBookings(previous =>
                previous.map(booking =>
                    booking._id === updatedBooking._id
                        ? updatedBooking
                        : booking
                )
            );

            setSelectedBooking(null);

            setSuccess(
                "Your demo booking has been cancelled."
            );

        } catch (err) {

            setCancelError(
                err.message ||
                "Unable to cancel booking."
            );

        } finally {
            setCancelling(false);
        }
    }

    return (

        <section className="mb-page">

            <header className="mb-header">
                <div>
                    <span className="mb-eyebrow">
                        YOUR CINEMA EXPERIENCE
                    </span>

                    <h1>My Bookings</h1>

                    <p>
                        View and manage your cinema bookings.
                    </p>
                </div>

                <Link
                    to="/showtimes"
                    className="mb-primary-button"
                >
                    <Ticket size={18} />
                    Book Tickets
                </Link>
            </header>

            {success && (
                <div
                    className="mb-success"
                    role="status"
                >
                    {success}
                </div>
            )}

            {loading ? (

                <div className="mb-state" role="status">
                    <LoaderCircle
                        className="mb-spinner"
                        size={36}
                    />
                    <h2>Loading bookings...</h2>
                </div>

            ) : error ? (

                <div className="mb-state" role="alert">
                    <AlertCircle size={42} />

                    <h2>Bookings Unavailable</h2>

                    <p>{error}</p>
                </div>

            ) : bookings.length === 0 ? (

                <div className="mb-state">
                    <Ticket size={48} />

                    <h2>No Bookings Yet</h2>

                    <p>
                        Your cinema bookings will appear here.
                    </p>

                    <Link
                        to="/showtimes"
                        className="mb-primary-button"
                    >
                        Browse Showtimes
                    </Link>
                </div>

            ) : (

                <>

                    <div className="mb-stats">

                        <div className="mb-stat">
                            <span>Total Bookings</span>
                            <strong>
                                {bookings.length}
                            </strong>
                        </div>

                        <div className="mb-stat">
                            <span>Confirmed</span>
                            <strong>
                                {bookings.filter(
                                    b => b.bookingStatus ===
                                        "confirmed"
                                ).length}
                            </strong>
                        </div>

                        <div className="mb-stat">
                            <span>Pending</span>
                            <strong>
                                {bookings.filter(
                                    b => b.bookingStatus ===
                                        "pending"
                                ).length}
                            </strong>
                        </div>

                        <div className="mb-stat">
                            <span>Cancelled</span>
                            <strong>
                                {bookings.filter(
                                    b => b.bookingStatus ===
                                        "cancelled"
                                ).length}
                            </strong>
                        </div>

                    </div>

                    <p className="mb-demo-notice">
                        Development demo bookings.
                        No real payments or refunds.
                    </p>

                    <div className="mb-list">

                        {bookings.map(booking => (

                            <article
                                className="mb-booking"
                                key={booking._id}
                            >

                                <div className="mb-booking-top">

                                    <div>
                                        <span className="mb-reference">
                                            {booking.bookingReference}
                                        </span>

                                        <h2>
                                            {booking.movie.title}
                                        </h2>
                                    </div>

                                    <span
                                        className={
                                            `mb-status mb-${booking.bookingStatus}`
                                        }
                                    >
                                        {booking.bookingStatus}
                                    </span>

                                </div>

                                <div className="mb-details">

                                    <div>
                                        <MapPin size={19} />

                                        <span>
                                            {booking.cinema.name}
                                            {" · "}
                                            {booking.hall.name}
                                        </span>
                                    </div>

                                    <div>
                                        <CalendarDays size={19} />

                                        <span>
                                            {formatDate(
                                                booking.startTime
                                            )}
                                        </span>
                                    </div>

                                    <div>
                                        <Clock size={19} />

                                        <span>
                                            {formatTime(
                                                booking.startTime
                                            )}
                                        </span>
                                    </div>

                                    <div>
                                        <Armchair size={19} />

                                        <span>
                                            Seats: {
                                                booking.selectedSeats
                                                    .map(seat =>
                                                        `${seat.row}${seat.seatNumber}`
                                                    )
                                                    .join(", ")
                                            }
                                        </span>
                                    </div>

                                </div>

                                <div className="mb-booking-bottom">

                                    <div className="mb-price">

                                        <span>Total Amount</span>

                                        <strong>
                                            {formatCurrency(
                                                booking.totalAmount
                                            )}
                                        </strong>

                                        <small>
                                            Payment: {
                                                booking.paymentStatus
                                            }
                                        </small>

                                    </div>

                                    <div className="mb-actions">

                                        {booking.bookingStatus ===
                                            "confirmed" &&
                                            booking.paymentStatus ===
                                            "paid" && (

                                                <button
                                                    type="button"
                                                    className="mb-primary-button"
                                                    onClick={() =>
                                                        handleOpenTicket(
                                                            booking
                                                        )
                                                    }
                                                >
                                                    <Ticket size={17} />
                                                    View Ticket
                                                </button>
                                            )}

                                        {canCancelBooking(booking) && (

                                            <button
                                                type="button"
                                                className="mb-cancel-button"
                                                onClick={() =>
                                                    openCancellation(
                                                        booking
                                                    )
                                                }
                                            >
                                                Cancel Booking
                                            </button>
                                        )}

                                    </div>

                                </div>

                            </article>

                        ))}

                    </div>

                </>

            )}

            {selectedTicket && (

                <div className="mb-overlay">

                    <div
                        className="mb-ticket-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Digital ticket"
                    >

                        <button
                            type="button"
                            className="mb-close"
                            aria-label="Close ticket"
                            onClick={() =>
                                setSelectedTicket(null)
                            }
                        >
                            <X size={22} />
                        </button>

                        <DigitalTicket
                            confirmation={selectedTicket}
                        />

                    </div>

                </div>

            )}

            {selectedBooking && (

                <div className="mb-overlay">

                    <div
                        className="mb-cancel-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="mb-cancel-title"
                    >

                        <AlertCircle size={42} />

                        <h2 id="mb-cancel-title">
                            Cancel Booking?
                        </h2>

                        <p>
                            Are you sure you want to cancel
                            your booking for{" "}
                            <strong>
                                {selectedBooking.movie.title}
                            </strong>
                            ?
                        </p>

                        <p>
                            This action cannot be undone.
                        </p>

                        {selectedBooking.paymentStatus ===
                            "paid" && (

                                <p className="mb-refund-notice">
                                    Payment status will be marked
                                    as refunded in this demo.
                                    No real refund will occur.
                                </p>
                            )}

                        {cancelError && (
                            <p
                                className="mb-error"
                                role="alert"
                            >
                                {cancelError}
                            </p>
                        )}

                        <div className="mb-modal-actions">

                            <button
                                type="button"
                                className="mb-secondary-button"
                                disabled={cancelling}
                                onClick={() =>
                                    setSelectedBooking(null)
                                }
                            >
                                Keep Booking
                            </button>

                            <button
                                type="button"
                                className="mb-primary-button"
                                disabled={cancelling}
                                onClick={handleCancellation}
                            >
                                {cancelling
                                    ? "Cancelling..."
                                    : "Confirm Cancellation"}
                            </button>

                        </div>

                    </div>

                </div>

            )}

        </section>
    );
}

export default MyBookings;