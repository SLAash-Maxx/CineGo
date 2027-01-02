import { useEffect, useState, useRef } from "react";
import {Link,useLocation,useNavigate} from "react-router-dom";
import {Film,MapPin,CalendarDays,Clock,Armchair,ArrowLeft,} from "lucide-react";
import BookingSummary from "../components/BookingSummary";
import BookingCountdown from "../components/BookingCountdown";
import { canResumeBookingPayment } from "../utils/bookingExpiry";
import {getCheckoutData,createLiveBooking,processLivePayment,recoverLivePayment,getLiveBookingTicket} from "../services/bookingApi";
import "./Checkout.css";
import { calculateBookingTotal } from "../utils/bookingPricing";
import PaymentForm from "../components/PaymentForm";
import { processSimulatedPayment } from "../services/paymentService";
import { createBookingConfirmation } from "../utils/bookingConfirmation";


function Checkout() {
    const location = useLocation();
    const navigate = useNavigate();
    const [booking, setBooking] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [showPayment, setShowPayment] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [paymentError, setPaymentError] = useState("");
    const [paymentResult, setPaymentResult] = useState(null);
    const paymentLock = useRef(false);
    const [paymentOutcomeUnknown, setPaymentOutcomeUnknown] = useState(false);
    const [paidBooking, setPaidBooking] = useState(null);
    const [recoveringPayment, setRecoveringPayment] = useState(false);
    const [recoveryMessage, setRecoveryMessage] = useState("");
    const [recoveryOutcome, setRecoveryOutcome] = useState(null);
    const recoveryLock = useRef(false);
    const [loadingTicket, setLoadingTicket] = useState(false);
    const [ticketError, setTicketError] = useState("");
    const ticketLock = useRef(false);
    const [liveBooking, setLiveBooking] = useState(null);
    const [bookingNow, setBookingNow] = useState(Date.now);
    const [creatingBooking, setCreatingBooking] = useState(false);
    const [bookingCreationError, setBookingCreationError] = useState("");
    const [bookingOutcomeUnknown, setBookingOutcomeUnknown] = useState(false);

    const bookingCreationLock = useRef(false);
    const checkoutVersion = useRef(0);

    useEffect(() => {
        let active = true;
        const controller = new AbortController();
        checkoutVersion.current += 1;
        bookingCreationLock.current = false;

        setLiveBooking(null);
        setCreatingBooking(false);
        setBookingCreationError("");
        setBookingOutcomeUnknown(false);
        paymentLock.current = false;

        setProcessing(false);
        setPaymentOutcomeUnknown(false);
        setPaidBooking(null);
        setRecoveringPayment(false);
        setRecoveryMessage("");
        setRecoveryOutcome(null);
        recoveryLock.current = false;
        setLoadingTicket(false);
        setTicketError("");
        ticketLock.current = false;

        setPaymentResult(null);
        setPaymentError("");

        setLoading(true);
        setBooking(null);
        setShowPayment(false);
        setPaymentError("");
        setPaymentResult(null);
        setError("");

        getCheckoutData(location.state, {signal: controller.signal})
            .then((data) => {
                if (active) setBooking(data);
            })
            .catch((err) => {
                if (active) setError(err.message);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
            checkoutVersion.current += 1;
            controller.abort();
        };
    }, [location.state]);

    useEffect(() => {
        if (!liveBooking || paidBooking) return;

        setBookingNow(Date.now());

        const timer = setInterval(() => {
            setBookingNow(Date.now());
        }, 1000);

        return () => clearInterval(timer);
    }, [liveBooking, paidBooking]);

    if (loading) {
        return (
            <section className="bk-checkout">
                <p role="status">Loading checkout...</p>
            </section>
        );
    }

    if (error || !booking) {
        return (
            <section className="bk-checkout">
                <div className="bk-card">
                    <h2>Checkout unavailable</h2>
                    <p role="alert">
                        {error || "No booking selected."}
                    </p>
                    <Link to="/showtimes">
                        Browse showtimes
                    </Link>
                </div>
            </section>
        );
    }

    let seatCount;
    let totalAmount;

    try {
        seatCount = booking.selectedSeats.length;

        totalAmount = calculateBookingTotal(
            booking.ticketPrice,
            seatCount
        );
    } catch (err) {
        return (
            <section className="bk-checkout">
                <div className="bk-card">
                    <h2>Invalid booking details</h2>
                    <p role="alert">{err.message}</p>
                    <Link to="/showtimes">
                        Browse showtimes
                    </Link>
                </div>
            </section>
        );
    }

    const demoPaymentEnabled =
        booking?.simulated === true &&
        location.state == null &&
        import.meta.env.DEV &&
        import.meta.env.VITE_BOOKING_MOCK === "true";

    const liveBookingExpired =
        Boolean(liveBooking) &&
        !paidBooking &&
        !canResumeBookingPayment(
            {
                ...liveBooking,
                simulated: false,
                startTime: booking.startTime
            },
            bookingNow
        );

    const livePaymentEnabled =
        booking?.simulated === false &&
        Boolean(liveBooking) &&
        liveBooking.bookingStatus === "pending" &&
        liveBooking.paymentStatus === "pending" &&
        !paidBooking &&
        !paymentOutcomeUnknown &&
        !liveBookingExpired;

    const paymentEnabled =
        demoPaymentEnabled || livePaymentEnabled;

    async function handleCreateLiveBooking() {
        if (
            booking.simulated !== false ||
            bookingCreationLock.current ||
            liveBooking ||
            bookingOutcomeUnknown
        ) {
            return;
        }

        const requestVersion = checkoutVersion.current;

        bookingCreationLock.current = true;
        setCreatingBooking(true);
        setBookingCreationError("");

        try {
            const result = await createLiveBooking({
                showtimeId: booking.showtimeId,
                seatIds: booking.selectedSeats.map(
                    (seat) => seat._id
                )
            });

            if (requestVersion !== checkoutVersion.current) {
                return;
            }

            setLiveBooking(result);

        } catch (err) {
            if (requestVersion !== checkoutVersion.current) {
                return;
            }

            const status = err.response?.status;

            if ([400, 401, 403, 404, 409, 422].includes(status)) {
                setBookingCreationError(
                    err.response?.data?.message ||
                    "Unable to create booking. Please review your selection."
                );

                bookingCreationLock.current = false;
            } else {
                setBookingOutcomeUnknown(true);

                setBookingCreationError(
                    "Booking status could not be confirmed. " +
                    "Check My Bookings before attempting another booking."
                );
            }
        } finally {
            if (requestVersion === checkoutVersion.current) {
                setCreatingBooking(false);
            }
        }
    }

    async function handleViewTicket() {
        if (
            !paidBooking ||
            booking?.simulated !== false ||
            processing ||
            recoveringPayment ||
            ticketLock.current
        ) {
            return;
        }

        const requestVersion = checkoutVersion.current;

        ticketLock.current = true;
        setLoadingTicket(true);
        setTicketError("");

        try {
            const confirmation = await getLiveBookingTicket(
                paidBooking,
                booking
            );

            if (requestVersion !== checkoutVersion.current) {
                return;
            }

            navigate("/booking/confirmation", {
                state: { confirmation },
                replace: true
            });

        } catch {
            if (requestVersion !== checkoutVersion.current) {
                return;
            }

            setTicketError(
                "Your payment is confirmed, but the digital " +
                "ticket could not be retrieved. Please try " +
                "viewing your ticket again. Do not pay again."
            );

        } finally {
            if (requestVersion === checkoutVersion.current) {
                ticketLock.current = false;
                setLoadingTicket(false);
            }
        }
    }

    async function handleRecoverPayment() {
        if (
            !liveBooking ||
            !paymentOutcomeUnknown ||
            processing ||
            recoveryLock.current ||
            paidBooking
        ) {
            return;
        }

        const requestVersion = checkoutVersion.current;

        recoveryLock.current = true;
        setRecoveringPayment(true);
        setRecoveryMessage("");
        setPaymentError("");

        try {
            const result = await recoverLivePayment(
                liveBooking
            );

            if (requestVersion !== checkoutVersion.current) {
                return;
            }

            setRecoveryOutcome(result.outcome);
            setLiveBooking(result.booking);

            if (result.outcome === "confirmed") {
                setPaidBooking(result.booking);
                setPaymentOutcomeUnknown(false);
                setShowPayment(false);

                setRecoveryMessage(
                    "Payment verified successfully. " +
                    "Your booking is confirmed."
                );

                return;
            }

            if (result.outcome === "pending") {
                setRecoveryMessage(
                    "Your booking is still pending. " +
                    "The previous payment may still be processing. " +
                    "Please verify the status again later."
                );

                return;
            }

            if (result.outcome === "expired") {
                setRecoveryMessage(
                    "Your pending booking has expired. " +
                    "Payment remains blocked. " +
                    "Verify the status again before making a new booking."
                );

                return;
            }

            if (result.outcome === "cancelled") {
                setRecoveryMessage(
                    "Your booking has been cancelled. " +
                    "Payment is no longer available."
                );
            }

        } catch (err) {
            if (requestVersion !== checkoutVersion.current) {
                return;
            }

            setRecoveryMessage(
                "Unable to verify payment status. " +
                "Please try checking the status again."
            );

        } finally {
            if (requestVersion === checkoutVersion.current) {
                recoveryLock.current = false;
                setRecoveringPayment(false);
            }
        }
    }

    async function handlePayment() {
        if (
            paymentLock.current ||
            paymentResult ||
            paidBooking ||
            paymentOutcomeUnknown
        ) {
            return;
        }

        if (
            booking.simulated === false &&
            !canResumeBookingPayment({
                ...liveBooking,
                simulated: false,
                startTime: booking.startTime
            })
        ) {
            setPaymentError(
                "Your booking has expired. Please make a new booking."
            );
            return;
        }

        if (!paymentEnabled) return;

        const requestVersion = checkoutVersion.current;

        paymentLock.current = true;
        setProcessing(true);
        setPaymentError("");

        try {
            if (booking.simulated === false) {
                const result = await processLivePayment(liveBooking);

                if (requestVersion !== checkoutVersion.current) {
                    return;
                }

                setPaidBooking(result);
                setShowPayment(false);

                return;
            }

            const result = await processSimulatedPayment({
                totalAmount
            });

            if (requestVersion !== checkoutVersion.current) {
                return;
            }

            const confirmation = createBookingConfirmation(
                booking,
                result
            );

            setPaymentResult(result);

            navigate("/booking/confirmation", {
                state: { confirmation },
                replace: true
            });

        } catch (err) {
            if (requestVersion !== checkoutVersion.current) {
                return;
            }

            const status = err.response?.status;

            if (
                booking.simulated === false &&
                ![400, 401, 403, 404, 422].includes(status)
            ) {
                setPaymentOutcomeUnknown(true);

                setPaymentError(
                    "Payment status could not be confirmed. " +
                    "Do not submit another payment until " +
                    "the booking status has been checked."
                );

                setShowPayment(false);

            } else {
                setPaymentError(
                    err.response?.data?.message ||
                    err.message ||
                    "Payment failed. Please try again."
                );

                paymentLock.current = false;
            }

        } finally {
            if (requestVersion === checkoutVersion.current) {
                setProcessing(false);
            }
        }
    }

    const showDate = new Date(
        booking.startTime
    ).toLocaleDateString("en-LK", {
        dateStyle: "full",
        timeZone: "Asia/Colombo"
    });

    const showTime = new Date(
        booking.startTime
    ).toLocaleTimeString("en-LK", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Colombo"
    });

    return (
        <section className="bk-checkout">

            <Link
                className="bk-back"
                to={`/seats?showtimeId=${booking.showtimeId}`}
            >
                <ArrowLeft size={18} />
                Back to seat selection
            </Link>

            <header className="bk-heading">
                <span>COMPLETE YOUR BOOKING</span>
                <h1>Checkout</h1>
                <p>
                    Review your movie and selected seats
                    before continuing.
                </p>
            </header>

            <div className="bk-progress">
                <span>1. Showtime</span>
                <span>2. Seats</span>
                <span className="bk-current">
                    3. Checkout
                </span>
                <span>4. Confirmation</span>
            </div>

            {!booking.simulated && (
                <div className="bk-preview-notice" role="status">
                    <strong>
                        {paidBooking
                            ? "Payment Completed"
                            : liveBooking
                                ? "Booking Created"
                                : "Live Checkout"}
                    </strong>

                    {paidBooking ? (
                        <p>
                            Your simulated payment was successful.
                            Your booking is confirmed.
                        </p>
                    ) : paymentOutcomeUnknown ? (
                        <p>
                            Payment status requires verification.
                            Do not submit another payment.
                        </p>
                    ) : liveBooking ? (
                        <p>
                            Your pending booking has been created.
                            Continue to simulated payment.
                            No real money will be charged.
                        </p>
                    ) : (
                        <p>
                            Review your selected seats and create
                            your pending booking.
                            No real payment will be charged.
                        </p>
                    )}
                </div>
            )}

            {booking.simulated && (
                <div className="bk-preview-notice" role="status">
                    <strong>Demo Mode</strong>
                    <p>
                        This is a simulated booking.
                        No real payment will be processed.
                    </p>
                </div>
            )}

            {bookingCreationError && (
                <p role="alert" className="bk-payment-error">
                    {bookingCreationError}
                </p>
            )}

            {liveBooking && (
                <div className="bk-payment-success" role="status">
                    <h3>
                        {paidBooking
                            ? "Booking Confirmed"
                            : paymentOutcomeUnknown
                                ? "Payment Verification Required"
                                : "Pending Booking Created"}
                    </h3>

                    <p>
                        Booking Reference: {liveBooking.bookingReference}
                    </p>

                    {!paidBooking && !paymentOutcomeUnknown && (
                        <div className="bk-expiry-time">
                            <span>Payment time remaining:</span>

                            <BookingCountdown
                                booking={{
                                    ...liveBooking,
                                    simulated: false,
                                    startTime: booking.startTime
                                }}
                            />
                        </div>
                    )}

                    <p>
                        Booking Status: {paidBooking
                            ? "Confirmed"
                            : paymentOutcomeUnknown
                                ? "Unverified"
                                : "Pending"}
                    </p>

                    <p>
                        Payment Status: {paidBooking
                            ? "Paid"
                            : paymentOutcomeUnknown
                                ? "Unverified"
                                : "Pending"}
                    </p>

                    <p>
                        Total Amount: {new Intl.NumberFormat("en-LK", {
                            style: "currency",
                            currency: "LKR"
                        }).format(liveBooking.totalAmount)}
                    </p>
                </div>
            )}

            {liveBookingExpired &&
                !paymentOutcomeUnknown &&
                !processing && (
                    <p role="alert" className="bk-payment-error">
                        Your booking has expired.
                        Please select your seats and make a new booking.
                    </p>
                )}

            {paymentError && (
                <p role="alert" className="bk-payment-error">
                    {paymentError}
                </p>
            )}

            {paymentResult && (
                <div className="bk-payment-success" role="status">
                    <h3>Simulated Payment Successful</h3>
                    <p>
                        Transaction ID: {paymentResult.transactionId}
                    </p>
                </div>
            )}

            <div className="bk-grid">

                <div className="bk-card">
                    <h2>Booking Details</h2>

                    <div className="bk-movie">
                        <div className="bk-movie-icon">
                            <Film size={36} />
                        </div>

                        <div>
                            <h2>{booking.movie.title}</h2>
                            <p>
                                {booking.movie.language}
                                {" | "}
                                {booking.movie.duration} min
                            </p>
                        </div>
                    </div>

                    <div className="bk-detail">
                        <MapPin size={20} />
                        <div>
                            <small>Cinema & Hall</small>
                            <strong>
                                {booking.cinema.name}
                            </strong>
                            <p>
                                {booking.hall.name}
                                {" | "}
                                {booking.hall.screenType}
                            </p>
                        </div>
                    </div>

                    <div className="bk-detail">
                        <CalendarDays size={20} />
                        <div>
                            <small>Date</small>
                            <strong>{showDate}</strong>
                        </div>
                    </div>

                    <div className="bk-detail">
                        <Clock size={20} />
                        <div>
                            <small>Showtime</small>
                            <strong>{showTime}</strong>
                        </div>
                    </div>

                    <div className="bk-detail">
                        <Armchair size={20} />
                        <div>
                            <small>Selected Seats</small>

                            <div className="bk-seats">
                                {booking.selectedSeats.map(
                                    (seat) => (
                                        <span key={seat._id}>
                                            {seat.row}
                                            {seat.seatNumber}
                                        </span>
                                    )
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {!booking.simulated && liveBooking &&
                    paymentOutcomeUnknown && (
                    <div className="bk-preview-notice" role="status">
                        <strong>Payment Verification Required</strong>

                        <p>
                            Your previous payment outcome is uncertain.
                            Verify the booking status before continuing.
                        </p>

                        <button
                            type="button"
                            className="bk-btn bk-btn-primary"
                            onClick={handleRecoverPayment}
                            disabled={
                                recoveringPayment ||
                                processing ||
                                recoveryOutcome === "cancelled"
                            }
                        >
                            {recoveringPayment
                                ? "Verifying Payment..."
                                : "Verify Payment Status"}
                        </button>
                    </div>
                )}

                {recoveryMessage && (
                    <div
                        className="bk-preview-notice"
                        role="status"
                        aria-live="polite"
                    >
                        <p>{recoveryMessage}</p>
                    </div>
                )}

                {!booking.simulated && paidBooking && (
                    <div className="bk-preview-notice">
                        <strong>Booking Confirmed</strong>

                        <p>
                            Your simulated payment was successful.
                            You can now view your digital ticket.
                        </p>

                        <button
                            type="button"
                            className="bk-btn bk-btn-primary"
                            onClick={handleViewTicket}
                            disabled={
                                loadingTicket ||
                                processing ||
                                recoveringPayment
                            }
                        >
                            {loadingTicket
                                ? "Loading Ticket..."
                                : ticketError
                                    ? "Retry Ticket Retrieval"
                                    : "View Digital Ticket"}
                        </button>

                        {ticketError && (
                            <p role="alert">
                                {ticketError}
                            </p>
                        )}
                    </div>
                )}

                {showPayment && paymentEnabled ? (
                    <PaymentForm
                        totalAmount={liveBooking?.totalAmount ?? totalAmount}
                        processing={processing}
                        completed={Boolean(paymentResult || paidBooking)}
                        onPay={handlePayment}
                        onCancel={() => setShowPayment(false)}
                    />
                ) : (
                    <BookingSummary
                        ticketPrice={
                            liveBooking
                                ? liveBooking.totalAmount / seatCount
                                : booking.ticketPrice
                        }
                        seatCount={seatCount}
                        totalAmount={liveBooking?.totalAmount ?? totalAmount}
                        processing={creatingBooking || processing}
                        paymentDisabled={
                            booking.simulated
                                ? !demoPaymentEnabled || Boolean(paymentResult)
                                : bookingOutcomeUnknown ||
                                paymentOutcomeUnknown ||
                                Boolean(paidBooking) ||
                                (Boolean(liveBooking) && !livePaymentEnabled)
                        }
                        buttonLabel={
                            paidBooking
                                ? "Payment Completed"
                                : paymentOutcomeUnknown
                                    ? "Verification Required"
                                    : booking.simulated || liveBooking
                                        ? "Continue to Payment"
                                        : "Create Pending Booking"
                        }
                        disabledMessage={
                            bookingOutcomeUnknown
                                ? "Booking outcome is uncertain. Do not retry yet."
                                : paymentOutcomeUnknown
                                    ? "Verify payment status before continuing."
                                    : paidBooking
                                        ? "Your booking has been confirmed."
                                        : undefined
                        }
                        onContinue={
                            booking.simulated || liveBooking
                                ? () => setShowPayment(true)
                                : handleCreateLiveBooking
                        }
                    />
                )}

            </div>
        </section>
    );
}

export default Checkout;