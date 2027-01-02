import { useState } from "react";
import "./PaymentForm.css";
import { CreditCard, ShieldCheck } from "lucide-react";

function PaymentForm({
    totalAmount,
    onPay,
    onCancel,
    processing,
    completed = false,
    cancelLabel = "Back to Checkout"
}) {
    const [accepted, setAccepted] = useState(false);

    const formattedAmount = new Intl.NumberFormat("en-LK", {
        style: "currency",
        currency: "LKR"
    }).format(totalAmount);

    function handleSubmit(event) {
        event.preventDefault();

        if (!accepted || processing || completed) return;

        onPay();
    }

    return (
        <form
            className="bk-card bk-payment-form"
            onSubmit={handleSubmit}
        >
            <h2>
                <CreditCard size={22} />
                Payment Details
            </h2>

            <div className="bk-payment-notice">
                <ShieldCheck size={24} />

                <div>
                    <strong>Simulated Payment</strong>
                    <p>
                        This is a demonstration payment.
                        No real money will be charged.
                    </p>
                </div>
            </div>

            <div className="bk-payment-method">
                <strong>Demo Card</strong>
                <p>Test payment method</p>
            </div>

            <div className="bk-total">
                <span>Amount to Pay</span>
                <strong>{formattedAmount}</strong>
            </div>

            <label className="bk-payment-consent">
                <input
                    type="checkbox"
                    checked={accepted}
                    disabled={processing || completed}
                    onChange={(event) =>
                        setAccepted(event.target.checked)
                    }
                />

                <span>
                    I understand this is a simulated payment.
                </span>
            </label>

            <button
                className="bk-payment-button"
                type="submit"
                disabled={!accepted || processing || completed}
            >
                {completed
                    ? "Payment Completed"
                    : processing
                        ? "Processing Payment..."
                        : `Pay ${formattedAmount}`}
            </button>

            <button
                className="bk-payment-cancel"
                type="button"
                disabled={processing || completed}
                onClick={onCancel}
            >
                {cancelLabel}
            </button>
        </form>
    );
}

export default PaymentForm;