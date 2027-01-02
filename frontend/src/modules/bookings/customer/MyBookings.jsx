import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {Ticket,CalendarDays,MapPin,Armchair,Clock,X,AlertCircle,LoaderCircle} from "lucide-react";
import DigitalTicket from "../components/DigitalTicket";
import BookingCountdown from "../components/BookingCountdown";
import {getLiveBookingTicket,processLivePayment,recoverLivePayment} from "../services/bookingApi";
import {canResumeBookingPayment} from "../utils/bookingExpiry";
import PaymentForm from "../components/PaymentForm";
import {getMyBookings,cancelBooking} from "../services/bookingHistoryService";
import {canCancelBooking} from "../utils/bookingCancellation";
import "./MyBookings.css";

function MyBookings() {

    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [reloadKey, setReloadKey] = useState(0);
    const [loadingTicket, setLoadingTicket] = useState(false);
    const [ticketError, setTicketError] = useState("");
    const ticketRequest = useRef(null);

    useEffect(() => {
        return () => {
            ticketRequest.current?.abort();
            ticketRequest.current = null;
        };
    }, []);

    const [selectedTicket, setSelectedTicket] =
        useState(null);

    const [selectedBooking, setSelectedBooking] =
        useState(null);

    const [cancelling, setCancelling] =
        useState(false);

    const [cancelError, setCancelError] =
        useState("");

    const [paymentBooking, setPaymentBooking] = useState(null);
    const [paying, setPaying] = useState(false);
    const [paymentError, setPaymentError] = useState("");
    const [paymentOutcomeUnknown, setPaymentOutcomeUnknown] =
        useState(false);
    const [recoveringPayment, setRecoveringPayment] =
        useState(false);

    const [bookingNow, setBookingNow] = useState(Date.now);

    const paymentLock = useRef(false);

    useEffect(() => {
        let active = true;
        const controller = new AbortController();

        async function loadBookings() {
            setLoading(true);
            setError("");

            try {
                const data = await getMyBookings({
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
    }, [reloadKey]);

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

    useEffect(() => {
        const timer = setInterval(() => {
            setBookingNow(Date.now());
        }, 1000);

        return () => clearInterval(timer);
    }, []);

    const hasExpiredPendingBooking = bookings.some(
        (booking) =>
            booking.simulated === false &&
            booking.bookingStatus === "pending" &&
            booking.paymentStatus === "pending" &&
            !booking.deletedAt &&
            !canResumeBookingPayment(booking, bookingNow)
    );

    useEffect(() => {
        if (
            !hasExpiredPendingBooking ||
            loading ||
            paying ||
            recoveringPayment ||
            cancelling ||
            loadingTicket ||
            paymentBooking ||
            selectedBooking ||
            selectedTicket
        ) {
            return;
        }

        const timer = setTimeout(() => {
            if (!paymentLock.current) {
                setReloadKey((previous) => previous + 1);
            }
        }, 10000);

        return () => clearTimeout(timer);
    }, [
        hasExpiredPendingBooking,
        loading,
        paying,
        recoveringPayment,
        cancelling,
        loadingTicket,
        paymentBooking,
        selectedBooking,
        selectedTicket,
        reloadKey
    ]);

    function openPayment(booking) {
        if (
            paymentLock.current ||
            paying ||
            recoveringPayment ||
            paymentBooking ||
            selectedBooking ||
            cancelling ||
            loadingTicket ||
            !canResumeBookingPayment(booking)
        ) {
            return;
        }

        setPaymentError("");
        setSuccess("");
        setPaymentOutcomeUnknown(false);
        setPaymentBooking(booking);
    }

    async function handleResumePayment() {
        if (
            !paymentBooking ||
            paymentLock.current ||
            paying ||
            recoveringPayment ||
            paymentOutcomeUnknown
        ) {
            return;
        }

        if (!canResumeBookingPayment(paymentBooking)) {
            setPaymentError(
                "This booking has expired. Please make a new booking."
            );
            return;
        }

        paymentLock.current = true;
        setPaying(true);
        setPaymentError("");

        try {
            const pendingBooking = {
                ...paymentBooking,
                seatIds: paymentBooking.selectedSeats.map(
                    (seat) => seat._id
                )
            };

            await processLivePayment(pendingBooking);

            setPaymentBooking(null);
            setPaymentOutcomeUnknown(false);
            setSuccess(
                "Payment successful. Your booking is confirmed."
            );

            setReloadKey((previous) => previous + 1);
        } catch (error) {
            setPaymentOutcomeUnknown(true);

            setPaymentError(
                "Payment could not be confirmed. Please verify your booking status before trying again."
            );
        } finally {
            paymentLock.current = false;
            setPaying(false);
        }
    }

    async function handleVerifyPayment() {
        if (
            !paymentBooking ||
            !paymentOutcomeUnknown ||
            paymentLock.current ||
            paying ||
            recoveringPayment
        ) {
            return;
        }

        paymentLock.current = true;
        setRecoveringPayment(true);
        setPaymentError("");

        try {
            const result = await recoverLivePayment({
                ...paymentBooking,
                seatIds: paymentBooking.selectedSeats.map(
                    (seat) => seat._id
                )
            });

            if (result.outcome === "confirmed") {
                setPaymentBooking(null);
                setPaymentOutcomeUnknown(false);

                setSuccess(
                    "Payment verified. Your booking is confirmed."
                );

                setReloadKey((previous) => previous + 1);
            } else if (result.outcome === "pending") {
                setPaymentError(
                    "Payment is not confirmed yet. Please verify again shortly."
                );
            } else if (
                result.outcome === "expired" ||
                result.outcome === "cancelled"
            ) {
                setPaymentError(
                    "This booking is no longer eligible for payment."
                );

                setPaymentBooking((previous) => ({
                    ...previous,
                    bookingStatus: result.booking.bookingStatus,
                    paymentStatus: result.booking.paymentStatus,
                    expiresAt: result.booking.expiresAt
                }));

                setPaymentOutcomeUnknown(false);
                setReloadKey((previous) => previous + 1);
            }
        } catch (error) {
            setPaymentError(
                "Unable to verify payment status. Please try verification again."
            );
        } finally {
            paymentLock.current = false;
            setRecoveringPayment(false);
        }
    }

    function openCancellation(booking) {
        setCancelError("");
        setSuccess("");
        setSelectedBooking(booking);
    }

    async function handleOpenTicket(booking) {
        if (
            ticketRequest.current ||
            booking.bookingStatus !== "confirmed" ||
            booking.paymentStatus !== "paid"
        ) {
            return;
        }

        setTicketError("");

        if (booking.simulated === true) {
            setSelectedTicket(booking);
            return;
        }

        const controller = new AbortController();

        ticketRequest.current = controller;
        setLoadingTicket(true);

        try {
            const paidBooking = {
                ...booking,
                seatIds: booking.selectedSeats.map(
                    seat => seat._id
                )
            };

            const ticket = await getLiveBookingTicket(
                paidBooking,
                booking,
                { signal: controller.signal }
            );

            if (!controller.signal.aborted) {
                setSelectedTicket(ticket);
            }
        } catch {
            if (!controller.signal.aborted) {
                setTicketError(
                    "Unable to retrieve your digital ticket. Please try again."
                );
            }
        } finally {
            if (ticketRequest.current === controller) {
                ticketRequest.current = null;
                setLoadingTicket(false);
            }
        }
    }

    async function handleCancellation() {
        if (
            !selectedBooking ||
            cancelling ||
            loadingTicket ||
            !canCancelBooking(selectedBooking)
        ) {
            return;
        }

        const booking = selectedBooking;

        setCancelling(true);
        setCancelError("");
        setSuccess("");

        try {
            const updatedBooking = await cancelBooking(
                booking._id
            );

            if (booking.simulated === true) {
                setBookings(previous =>
                    previous.map(item =>
                        item._id === updatedBooking._id
                            ? updatedBooking
                            : item
                    )
                );
            } else {
                setReloadKey(previous => previous + 1);
            }

            setSelectedBooking(null);
            setSelectedTicket(null);

            setSuccess(
                booking.simulated === true
                    ? "Your demo booking has been cancelled."
                    : "Your booking has been cancelled successfully."
            );

        } catch (err) {
            if (booking.simulated === true) {
                setCancelError(
                    err.message ||
                    "Unable to cancel booking."
                );
            } else {
                setSelectedBooking(null);

                setSuccess(
                    "Cancellation could not be verified. Check the refreshed booking status before trying again."
                );

                setReloadKey(previous => previous + 1);
            }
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

            {ticketError && (
                <p className="mb-error" role="alert">
                    {ticketError}
                </p>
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

                    <button
                        type="button"
                        className="mb-primary-button"
                        onClick={() =>
                            setReloadKey(previous => previous + 1)
                        }
                    >
                        Try Again
                    </button>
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
                        {bookings.every(booking => booking.simulated === true)
                            ? "Development demo bookings. No real payments or refunds."
                            : "Your saved cinema bookings. Payments and refunds are simulated."}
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

                                    <div className="mb-status-group">
                                        <span
                                            className={
                                                `mb-status mb-${booking.bookingStatus}`
                                            }
                                        >
                                            {booking.bookingStatus}
                                        </span>

                                        <BookingCountdown booking={booking} />
                                    </div>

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

                                        {canResumeBookingPayment(booking, bookingNow) && (
                                            <button
                                                type="button"
                                                className="mb-pay-button"
                                                disabled={
                                                    paying ||
                                                    recoveringPayment ||
                                                    Boolean(paymentBooking) ||
                                                    Boolean(selectedBooking) ||
                                                    cancelling ||
                                                    Boolean(loadingTicket)
                                                }
                                                onClick={() => openPayment(booking)}
                                            >
                                                Pay Now
                                            </button>
                                        )}

                                        {booking.bookingStatus ===
                                            "confirmed" &&
                                            booking.paymentStatus ===
                                            "paid" && (

                                                <button
                                                    type="button"
                                                    disabled={loadingTicket}
                                                    className="mb-primary-button"
                                                    onClick={() =>
                                                        handleOpenTicket(
                                                            booking
                                                        )
                                                    }
                                                >
                                                    <Ticket size={17} />
                                                    {loadingTicket ? "Loading Ticket..." : "View Ticket"}
                                                </button>
                                            )}

                                        {canCancelBooking(booking) && (

                                            <button
                                                type="button"
                                                className="mb-cancel-button"
                                                disabled={loadingTicket || cancelling}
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

            {paymentBooking && (
                <div className="mb-payment-overlay">
                    <div
                        className="mb-payment-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Complete booking payment"
                    >
                        <h2>Complete Your Booking</h2>

                        <p>{paymentBooking.movie.title}</p>

                        <BookingCountdown booking={paymentBooking} />

                        {paymentError && (
                            <p
                                className="mb-payment-error"
                                role="alert"
                            >
                                {paymentError}
                            </p>
                        )}

                        {paymentOutcomeUnknown ? (
                            <button
                                type="button"
                                className="mb-pay-button"
                                disabled={recoveringPayment || paying}
                                onClick={handleVerifyPayment}
                            >
                                {recoveringPayment
                                    ? "Verifying Payment..."
                                    : "Verify Payment"}
                            </button>
                            ) : (paying || canResumeBookingPayment(
                                paymentBooking,
                                bookingNow
                            )) ? (
                            <PaymentForm
                                totalAmount={paymentBooking.totalAmount}
                                processing={paying}
                                cancelLabel="Back to My Bookings"
                                onPay={handleResumePayment}
                                onCancel={() => {
                                    if (!paymentLock.current) {
                                        setPaymentBooking(null);
                                        setPaymentError("");
                                    }
                                }}
                            />
                        ) : (
                            <p>
                                This booking is no longer eligible for payment.
                            </p>
                        )}

                        {!paying &&
                            !recoveringPayment &&
                            (paymentOutcomeUnknown ||
                                !canResumeBookingPayment(paymentBooking, bookingNow)) && (
                                <button
                                    type="button"
                                    className="mb-payment-close"
                                    disabled={recoveringPayment}
                                    onClick={() => {
                                        if (paymentLock.current) return;

                                        setPaymentBooking(null);
                                        setPaymentError("");
                                        setReloadKey((previous) => previous + 1);
                                    }}
                                >
                                    Back to My Bookings
                                </button>
                            )}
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
                                    If cancellation succeeds, your payment
                                    status will be marked as refunded.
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