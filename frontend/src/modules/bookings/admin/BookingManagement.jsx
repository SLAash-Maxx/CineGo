
import { useEffect, useState } from "react";
import {
    Ticket,
    CheckCircle,
    Clock,
    XCircle,
    Wallet,
    Eye,
    RefreshCw
} from "lucide-react";

import {
    fetchAdminBookings
} from "../services/adminBookingService";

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

    useEffect(() => {
        let active = true;

        async function loadBookings() {
            setLoading(true);
            setError("");

            try {
                const data = await fetchAdminBookings();

                if (active) {
                    setBookings(data);
                }
            } catch (err) {
                if (active) {
                    setError(err.message);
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
    }, [refreshKey]);

    const stats = calculateBookingStatistics(bookings);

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
            label: "Demo Revenue",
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
                </div>

                <button
                    className="abm-button"
                    disabled={loading}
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
                        Development demo mode. No real payments
                        or database changes are performed.
                    </div>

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
                                    {bookings.length === 0 ? (
                                        <tr>
                                            <td colSpan={9}>
                                                No bookings found.
                                            </td>
                                        </tr>
                                    ) : bookings.map(booking => (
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
