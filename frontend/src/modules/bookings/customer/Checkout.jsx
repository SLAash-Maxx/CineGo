import { useEffect, useState, useRef } from "react";
import {Link,useLocation,useNavigate} from "react-router-dom";
import {Film,MapPin,CalendarDays,Clock,Armchair,ArrowLeft,} from "lucide-react";
import BookingSummary from "../components/BookingSummary";
import {getCheckoutData,createLiveBooking} from "../services/bookingApi";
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
    const [liveBooking, setLiveBooking] = useState(null);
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

    const paymentEnabled =
        booking?.simulated === true &&
        location.state == null &&
        import.meta.env.DEV &&
        import.meta.env.VITE_BOOKING_MOCK === "true";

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

    async function handlePayment() {
        if (
            !paymentEnabled ||
            paymentLock.current ||
            paymentResult
        ) {
            return;
        }

        paymentLock.current = true;
        setProcessing(true);
        setPaymentError("");

        try {
            const result = await processSimulatedPayment({
                totalAmount
            });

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
            setPaymentError(
                err.message || "Payment failed. Please try again."
            );

            paymentLock.current = false;
        } finally {
            setProcessing(false);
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
                        {liveBooking ? "Booking Created" : "Live Checkout"}
                    </strong>

                    {liveBooking ? (
                        <p>
                            Your pending booking has been created.
                            Payment confirmation is not yet available.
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
                    <h3>Pending Booking Created</h3>

                    <p>
                        Booking Reference: {liveBooking.bookingReference}
                    </p>

                    <p>Booking Status: Pending</p>
                    <p>Payment Status: Pending</p>

                    <p>
                        Total Amount: {new Intl.NumberFormat("en-LK", {
                            style: "currency",
                            currency: "LKR"
                        }).format(liveBooking.totalAmount)}
                    </p>
                </div>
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

                {showPayment && paymentEnabled ? (
                    <PaymentForm
                        totalAmount={totalAmount}
                        processing={processing}
                        completed={Boolean(paymentResult)}
                        onPay={handlePayment}
                        onCancel={() => setShowPayment(false)}
                    />
                ) : (
                    <BookingSummary
                        ticketPrice={booking.ticketPrice}
                        seatCount={seatCount}
                        totalAmount={liveBooking?.totalAmount ?? totalAmount}
                        processing={creatingBooking}
                        paymentDisabled={
                            booking.simulated
                                ? !paymentEnabled
                                : Boolean(liveBooking) || bookingOutcomeUnknown
                        }
                        buttonLabel={
                            booking.simulated
                                ? "Continue to Payment"
                                : liveBooking
                                    ? "Booking Created"
                                    : "Create Pending Booking"
                        }
                        disabledMessage={
                            bookingOutcomeUnknown
                                ? "Booking outcome is uncertain. Do not retry yet."
                                : liveBooking
                                    ? "Payment integration is pending."
                                    : undefined
                        }
                        onContinue={
                            booking.simulated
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