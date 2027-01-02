import { filterBookings } from "../utils/bookingFilters.js";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    Ticket,
    CheckCircle,
    Clock,
    XCircle,
    Wallet,
    Eye,
    RefreshCw,
    Search,
    FilterX
} from "lucide-react";

import {
    fetchAdminBookings,
    confirmBooking,
    cancelBooking,
    deleteBooking
} from "../services/adminBookingService";

import {
    canConfirmAdminBooking,
    canCancelAdminBooking,
    canDeleteAdminBooking
} from "../utils/adminBookingValidation.js";

import {
    calculateBookingStatistics
} from "../utils/bookingStatistics";

import "./BookingManagement.css";

const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-LK", {
        style: "currency",
        currency: "LKR"
    }).format(amount);

const formatDate = (date) =>
    new Date(date).toLocaleString("en-LK", {
        timeZone: "Asia/Colombo",
        dateStyle: "medium",
        timeStyle: "short"
    });

export default function BookingManagement() {

    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selectedBooking, setSelectedBooking] = useState(null);
    const [refreshKey, setRefreshKey] = useState(0);
    const [search, setSearch] = useState("");
    const [bookingStatus, setBookingStatus] = useState("all");
    const [paymentStatus, setPaymentStatus] = useState("all");
    const [processing, setProcessing] = useState(false);
    const [actionError, setActionError] = useState("");
    const [actionSuccess, setActionSuccess] = useState("");

    useEffect(() => {
        let active = true;
        const controller = new AbortController();

        async function loadBookings() {
            setLoading(true);
            setError("");

            try {
                const data = await fetchAdminBookings({
                    signal: controller.signal
                });

                if (active) {
                    setBookings(data);
                }
            } catch (err) {
                if (active && !controller.signal.aborted) {
                    setBookings([]);
                    setError(
                        err.response?.data?.message ||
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
            controller.abort();
        };
    }, [refreshKey]);

    const stats = calculateBookingStatistics(bookings);

    const filteredBookings = filterBookings(bookings, {
        search,
        bookingStatus,
        paymentStatus
    });

    function resetFilters() {
        setSearch("");
        setBookingStatus("all");
        setPaymentStatus("all");
    }

    async function handleBookingAction(action, booking) {
        if (processing || loading || !booking) return;

        const allowed =
            action === "confirm"
                ? canConfirmAdminBooking(booking)
                : action === "cancel"
                    ? canCancelAdminBooking(booking)
                    : action === "delete"
                        ? canDeleteAdminBooking(booking)
                        : false;

        if (!allowed) {
            setActionError("This booking action is not available.");
            return;
        }

        const confirmed = window.confirm(
            `Are you sure you want to ${action} booking ${booking.bookingReference}?`
        );

        if (!confirmed) return;

        setProcessing(true);
        setActionError("");
        setActionSuccess("");

        try {
            let updatedBooking;

            if (action === "confirm") {
                updatedBooking = await confirmBooking(booking._id);
            } else if (action === "cancel") {
                updatedBooking = await cancelBooking(booking._id);
            } else if (action === "delete") {
                updatedBooking = await deleteBooking(booking._id);
            }

            if (booking.simulated === true) {
                setBookings(current =>
                    current
                        .map(item =>
                            item._id === booking._id
                                ? updatedBooking
                                : item
                        )
                        .filter(item => !item.deletedAt)
                );
            } else {
                setLoading(true);
                setRefreshKey(current => current + 1);
            }

            setSelectedBooking(null);

            setActionSuccess(
                `Booking ${
                    action === "confirm"
                        ? "confirmed"
                        : action === "cancel"
                            ? "cancelled"
                            : "deleted"
                } successfully.`
            );

        } catch (err) {
            setActionError(
                err.response?.data?.message ||
                err.message ||
                "Unable to complete booking action."
            );

            if (booking.simulated === false) {
                setSelectedBooking(null);
                setLoading(true);
                setRefreshKey(current => current + 1);
            }
        } finally {
            setProcessing(false);
        }
    }

    const cards = [
        {
            label: "Total Bookings",
            value: stats.totalBookings,
            icon: Ticket,
            color: "red"
        },
        {
            label: "Confirmed",
            value: stats.confirmedBookings,
            icon: CheckCircle,
            color: "green"
        },
        {
            label: "Pending",
            value: stats.pendingBookings,
            icon: Clock,
            color: "yellow"
        },
        {
            label: "Cancelled",
            value: stats.cancelledBookings,
            icon: XCircle,
            color: "red"
        },
        {
            label: "Simulated Revenue",
            value: formatCurrency(stats.totalRevenue),
            icon: Wallet,
            color: "green"
        }
    ];

    return (
        <section className="abm-page">

            <header className="abm-header">
                <div>
                    <h1>Booking Management</h1>
                    <p>Manage and monitor cinema bookings.</p>
                    <Link
                        to="/my-bookings"
                        className="abm-view-button"
                    >
                        Customer Bookings
                    </Link>
                </div>

                <button
                    className="abm-button"
                    disabled={loading || processing}
                    onClick={() => setRefreshKey(key => key + 1)}
                >
                    <RefreshCw size={18} />
                    Refresh
                </button>
            </header>

            {loading ? (
                <div className="abm-message">
                    Loading bookings...
                </div>
            ) : error ? (
                <div className="abm-message abm-error" role="alert">
                    {error}
                </div>
            ) : (
                <>
                    <div className="abm-notice">
                        {import.meta.env.DEV &&
                        import.meta.env.VITE_BOOKING_MOCK === "true"
                            ? "Development demo mode. No real payments or database changes are performed."
                            : "Live database bookings. Payments and refunds are simulated."}
                    </div>

                    {actionSuccess && (
                        <div className="abm-action-success" role="status">
                            {actionSuccess}
                        </div>
                    )}

                    {actionError && (
                        <div className="abm-message abm-error" role="alert">
                            {actionError}
                        </div>
                    )}

                    <div className="abm-stats">
                        {cards.map(({ label, value, icon: Icon, color }) => (
                            <article className="abm-stat-card" key={label}>
                                <Icon
                                    size={24}
                                    className={`abm-icon-${color}`}
                                />
                                <span>{label}</span>
                                <strong>{value}</strong>
                            </article>
                        ))}
                    </div>

                    <div className="abm-table-panel">
                        <h2>All Bookings</h2>


                        <div className="abm-filters">

                            <div className="abm-search">
                                <Search size={18} />

                                <input
                                    type="search"
                                    placeholder="Search bookings..."
                                    aria-label="Search bookings"
                                    value={search}
                                    onChange={event => setSearch(event.target.value)}
                                />
                            </div>

                            <select
                                aria-label="Booking status"
                                value={bookingStatus}
                                onChange={event => setBookingStatus(event.target.value)}
                            >
                                <option value="all">All Booking Statuses</option>
                                <option value="confirmed">Confirmed</option>
                                <option value="pending">Pending</option>
                                <option value="cancelled">Cancelled</option>
                            </select>

                            <select
                                aria-label="Payment status"
                                value={paymentStatus}
                                onChange={event => setPaymentStatus(event.target.value)}
                            >
                                <option value="all">All Payment Statuses</option>
                                <option value="paid">Paid</option>
                                <option value="pending">Pending</option>
                                <option value="failed">Failed</option>
                                <option value="refunded">Refunded</option>
                            </select>

                            <button
                                type="button"
                                className="abm-view-button"
                                onClick={resetFilters}
                            >
                                <FilterX size={16} />
                                Reset
                            </button>

                        </div>

                        <p className="abm-result-count">
                            Showing {filteredBookings.length} of {bookings.length} bookings
                        </p>


                        <div className="abm-table-wrapper">
                            <table className="abm-table">
                                <thead>
                                    <tr>
                                        <th>Reference</th>
                                        <th>Movie</th>
                                        <th>Cinema</th>
                                        <th>Showtime</th>
                                        <th>Seats</th>
                                        <th>Amount</th>
                                        <th>Booking</th>
                                        <th>Payment</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {filteredBookings.length === 0 ? (
                                        <tr>
                                            <td colSpan={9}>
                                                No bookings found.
                                            </td>
                                        </tr>
                                    ) : filteredBookings.map(booking => (
                                        <tr key={booking._id}>
                                            <td>
                                                {booking.bookingReference}
                                            </td>
                                            <td>{booking.movie.title}</td>
                                            <td>{booking.cinema.name}</td>
                                            <td>{formatDate(booking.startTime)}</td>
                                            <td>
                                                {booking.selectedSeats.map(
                                                    seat => `${seat.row}${seat.seatNumber}`
                                                ).join(", ")}
                                            </td>
                                            <td>
                                                {formatCurrency(booking.totalAmount)}
                                            </td>
                                            <td>
                                                <span className={`abm-status ${booking.bookingStatus}`}>
                                                    {booking.bookingStatus}
                                                </span>
                                                {booking.checkInStatus && (
                                                    <span
                                                        className={`abm-checkin-indicator ${
                                                            booking.checkInStatus === "checked_in"
                                                                ? "checked-in"
                                                                : "not-checked-in"
                                                        }`}
                                                    >
                                                        {booking.checkInStatus === "checked_in"
                                                            ? "Checked In"
                                                            : "Not Checked In"}
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                <span className={`abm-status ${booking.paymentStatus}`}>
                                                    {booking.paymentStatus}
                                                </span>
                                            </td>
                                            <td>
                                                <button
                                                    className="abm-view-button"
                                                    onClick={() => setSelectedBooking(booking)}
                                                >
                                                    <Eye size={16} />
                                                    View
                                                </button>
                                                {canConfirmAdminBooking(booking) && (
                                                    <button
                                                        className="abm-action-button confirm"
                                                        disabled={processing}
                                                        onClick={() => handleBookingAction("confirm", booking)}
                                                    >
                                                        Confirm
                                                    </button>
                                                )}

                                                {canCancelAdminBooking(booking) && (
                                                    <button
                                                        className="abm-action-button cancel"
                                                        disabled={processing}
                                                        onClick={() => handleBookingAction("cancel", booking)}
                                                    >
                                                        Cancel
                                                    </button>
                                                )}

                                                {canDeleteAdminBooking(booking) && (
                                                    <button
                                                        className="abm-action-button delete"
                                                        disabled={processing}
                                                        onClick={() => handleBookingAction("delete", booking)}
                                                    >
                                                        Delete
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}

            {selectedBooking && (
                <div className="abm-overlay">
                    <section
                        className="abm-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="abm-dialog-title"
                    >
                        <h2 id="abm-dialog-title">Booking Details</h2>

                        <div className="abm-details">
                            <p><span>Reference</span>{selectedBooking.bookingReference}</p>
                            <p><span>Movie</span>{selectedBooking.movie.title}</p>
                            <p><span>Cinema</span>{selectedBooking.cinema.name}</p>
                            <p><span>Hall</span>{selectedBooking.hall.name}</p>
                            <p><span>Showtime</span>{formatDate(selectedBooking.startTime)}</p>
                            <p>
                                <span>Seats</span>
                                {selectedBooking.selectedSeats.map(
                                    seat => `${seat.row}${seat.seatNumber}`
                                ).join(", ")}
                            </p>
                            <p><span>Tickets</span>{selectedBooking.seatCount}</p>
                            <p><span>Amount</span>{formatCurrency(selectedBooking.totalAmount)}</p>
                            <p><span>Booking Status</span>{selectedBooking.bookingStatus}</p>
                            <p><span>Payment Status</span>{selectedBooking.paymentStatus}</p>
                            {selectedBooking.checkInStatus && (
                                <p>
                                    <span>Check-In Status</span>
                                    {selectedBooking.checkInStatus === "checked_in"
                                        ? "Checked In"
                                        : "Not Checked In"}
                                </p>
                            )}
                            <p><span>Transaction</span>{selectedBooking.transactionId || "Not available"}</p>
                            <p><span>Created At</span>{formatDate(selectedBooking.createdAt)}</p>
                        </div>

                        <button
                            className="abm-button"
                            onClick={() => setSelectedBooking(null)}
                        >
                            Close
                        </button>
                    </section>
                </div>
            )}
        </section>
    );
}
