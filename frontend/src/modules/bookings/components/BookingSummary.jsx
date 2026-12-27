import { CreditCard } from "lucide-react";

function BookingSummary({
    ticketPrice,
    seatCount,
    totalAmount,
    paymentDisabled = true,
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
                disabled={paymentDisabled}
                onClick={onContinue}
            >
                <CreditCard size={20} />
                Continue to Payment
            </button>

            {paymentDisabled && (
                <p className="bk-note">
                    Payment will be available after
                    checkout integration.
                </p>
            )}
        </aside>
    );
}

export default BookingSummary;