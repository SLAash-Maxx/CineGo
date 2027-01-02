import { Link, useLocation } from "react-router-dom";
import { CheckCircle, ArrowRight, Ticket } from "lucide-react";
import DigitalTicket from "../components/DigitalTicket";
import { calculateBookingTotal } from "../utils/bookingPricing";
import { validateCheckoutData } from "../utils/checkoutValidation";
import "./BookingConfirmation.css";

function BookingConfirmation() {
    const location = useLocation();
    const confirmation = location.state?.confirmation;

    const demoEnabled =
        import.meta.env.DEV &&
        import.meta.env.VITE_BOOKING_MOCK === "true";

    let validConfirmation = false;

    try {
        if (demoEnabled && confirmation && confirmation.simulated === true) {
            validateCheckoutData(confirmation);

            validConfirmation =
                confirmation.bookingStatus === "confirmed" &&
                confirmation.paymentStatus === "paid" &&
                confirmation.currency === "LKR" &&
                typeof confirmation.bookingReference === "string" &&
                confirmation.bookingReference.startsWith("CG-DEMO-") &&
                typeof confirmation.transactionId === "string" &&
                confirmation.transactionId.startsWith("DEMO-") &&
                Number.isFinite(Date.parse(confirmation.confirmedAt)) &&
                confirmation.totalAmount === calculateBookingTotal(
                    confirmation.ticketPrice,
                    confirmation.selectedSeats.length
                );
        } else if (confirmation && confirmation.simulated === false) {
            validateCheckoutData(confirmation);

            validConfirmation =
                confirmation.bookingStatus === "confirmed" &&
                confirmation.paymentStatus === "paid" &&
                confirmation.currency === "LKR" &&
                typeof confirmation.bookingId === "string" &&
                /^[a-f0-9]{24}$/i.test(confirmation.bookingId) &&
                typeof confirmation.bookingReference === "string" &&
                confirmation.bookingReference.trim().length > 0 &&
                typeof confirmation.qrToken === "string" &&
                confirmation.qrToken.trim().length > 0 &&
                Number.isFinite(confirmation.totalAmount) &&
                confirmation.totalAmount >= 0;
        }
    } catch {
        validConfirmation = false;
    }

    const ticketConfirmation = validConfirmation
        ? {
            ...confirmation,
            qrToken: confirmation.qrToken || null,
            checkInStatus: confirmation.checkInStatus || "not_checked_in",
            checkedInAt: confirmation.checkedInAt || null
        }
        : null;

    if (!validConfirmation) {
        return (
            <section className="bk-confirmation">
                <div className="bk-confirmation-empty">
                    <Ticket size={48} />

                    <h1>Confirmation Unavailable</h1>

                    <p role="alert">
                        No valid booking confirmation was found.
                        Please complete the checkout process.
                    </p>

                    <Link
                        to="/showtimes"
                        className="bk-confirmation-primary"
                    >
                        Browse Showtimes
                        <ArrowRight size={18} />
                    </Link>
                </div>
            </section>
        );
    }

    return (
        <section className="bk-confirmation">
            <header className="bk-confirmation-heading">
                <div className="bk-confirmation-icon">
                    <CheckCircle size={48} />
                </div>

                <span>
                    {confirmation.simulated
                        ? "DEMO BOOKING COMPLETED"
                        : "BOOKING CONFIRMED"}
                </span>

                <h1>Booking Successful!</h1>

                <p>
                    {confirmation.simulated
                        ? "Your simulated payment was successful. Your demo digital ticket is ready."
                        : "Your booking is confirmed and your digital ticket is ready. No real payment was charged."}
                </p>
            </header>

            <div className="bk-confirmation-progress">
                <span>1. Showtime</span>
                <span>2. Seats</span>
                <span>3. Checkout</span>
                <span className="bk-confirmation-current">
                    4. Confirmation
                </span>
            </div>

            <DigitalTicket confirmation={ticketConfirmation} />

            <div className="bk-confirmation-actions">
                <Link
                    to="/showtimes"
                    className="bk-confirmation-primary"
                >
                    Browse More Showtimes
                    <ArrowRight size={18} />
                </Link>

                <Link
                    to="/"
                    className="bk-confirmation-secondary"
                >
                    Back to Home
                </Link>
            </div>
        </section>
    );
}

export default BookingConfirmation;