import { CreditCard } from "lucide-react";

function BookingSummary({
    ticketPrice,
    seatCount,
    totalAmount,
    paymentDisabled = true,
    processing = false,
    buttonLabel = "Continue to Payment",
    disabledMessage = "Payment will be available after checkout integration.",
    onContinue
}) {
    const formatCurrency = (amount) =>
        new Intl.NumberFormat("en-LK", {
            style: "currency",
            currency: "LKR"
        }).format(amount);

    return (
        <aside className="bk-card bk-summary">
            <h2>Order Summary</h2>

            <div className="bk-price-row">
                <span>Ticket price</span>
                <strong>
                    {formatCurrency(ticketPrice)}
                </strong>
            </div>

            <div className="bk-price-row">
                <span>Number of tickets</span>
                <strong>{seatCount}</strong>
            </div>

            <div className="bk-total">
                <span>Total Amount</span>
                <strong>
                    {formatCurrency(totalAmount)}
                </strong>
            </div>

            <button
                className="bk-payment-button"
                type="button"
                disabled={paymentDisabled || processing}
                onClick={onContinue}
            >
                <CreditCard size={20} />
                {processing ? "Creating Booking..." : buttonLabel}
            </button>

            {paymentDisabled && disabledMessage && (
                <p className="bk-note">
                    {disabledMessage}
                </p>
            )}
        </aside>
    );
}

export default BookingSummary;