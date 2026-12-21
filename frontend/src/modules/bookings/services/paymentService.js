export function createSimulatedPaymentService({
    enabled = false,
    delayMs = 1500
} = {}) {
    return async function processPayment({
        totalAmount,
        simulateFailure = false
    }) {
        if (!enabled) {
            throw new Error(
                "Simulated payment is unavailable."
            );
        }

        if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
            throw new Error("Invalid payment amount.");
        }

        await new Promise((resolve) =>
            setTimeout(resolve, delayMs)
        );

        if (simulateFailure) {
            throw new Error(
                "Payment failed. Please try again."
            );
        }

        return {
            success: true,
            simulated: true,
            transactionId: `DEMO-${crypto.randomUUID()}`,
            amount: totalAmount,
            currency: "LKR",
            paymentStatus: "paid",
            paidAt: new Date().toISOString()
        };
    };
}

export const processSimulatedPayment =
    createSimulatedPaymentService({
        enabled:
            import.meta.env?.DEV === true &&
            import.meta.env?.VITE_BOOKING_MOCK === "true"
    });