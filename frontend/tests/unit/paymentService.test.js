import test from "node:test";
import assert from "node:assert/strict";
import {
    createSimulatedPaymentService,
    processSimulatedPayment
} from "../../src/modules/bookings/services/paymentService.js";

const processPayment = createSimulatedPaymentService({
    enabled: true,
    delayMs: 0
});

test("processes a valid simulated payment", async () => {
    const result = await processPayment({
        totalAmount: 3000
    });

    assert.equal(result.success, true);
    assert.equal(result.simulated, true);
    assert.equal(result.amount, 3000);
    assert.equal(result.currency, "LKR");
    assert.equal(result.paymentStatus, "paid");
});

test("generates a valid transaction ID", async () => {
    const result = await processPayment({
        totalAmount: 3000
    });

    assert.match(result.transactionId, /^DEMO-/);
});

test("generates unique transaction IDs", async () => {
    const first = await processPayment({
        totalAmount: 3000
    });

    const second = await processPayment({
        totalAmount: 3000
    });

    assert.notEqual(
        first.transactionId,
        second.transactionId
    );
});

test("returns a valid payment timestamp", async () => {
    const result = await processPayment({
        totalAmount: 3000
    });

    assert.ok(Number.isFinite(Date.parse(result.paidAt)));
});

test("rejects a zero payment amount", async () => {
    await assert.rejects(
        processPayment({ totalAmount: 0 }),
        /Invalid payment amount/
    );
});

test("rejects a negative payment amount", async () => {
    await assert.rejects(
        processPayment({ totalAmount: -100 }),
        /Invalid payment amount/
    );
});

test("rejects a string payment amount", async () => {
    await assert.rejects(
        processPayment({ totalAmount: "3000" }),
        /Invalid payment amount/
    );
});

test("rejects a NaN payment amount", async () => {
    await assert.rejects(
        processPayment({ totalAmount: NaN }),
        /Invalid payment amount/
    );
});

test("rejects an infinite payment amount", async () => {
    await assert.rejects(
        processPayment({ totalAmount: Infinity }),
        /Invalid payment amount/
    );
});

test("rejects a missing payment amount", async () => {
    await assert.rejects(
        processPayment({}),
        /Invalid payment amount/
    );
});

test("handles a simulated payment failure", async () => {
    await assert.rejects(
        processPayment({
            totalAmount: 3000,
            simulateFailure: true
        }),
        /Payment failed/
    );
});

test("allows retry after a simulated failure", async () => {
    await assert.rejects(
        processPayment({
            totalAmount: 3000,
            simulateFailure: true
        }),
        /Payment failed/
    );

    const result = await processPayment({
        totalAmount: 3000
    });

    assert.equal(result.success, true);
});

test("rejects payments when simulation is disabled", async () => {
    const disabledPayment =
        createSimulatedPaymentService({
            enabled: false,
            delayMs: 0
        });

    await assert.rejects(
        disabledPayment({ totalAmount: 3000 }),
        /Simulated payment is unavailable/
    );
});

test("default payment service is disabled in Node", async () => {
    await assert.rejects(
        processSimulatedPayment({
            totalAmount: 3000
        }),
        /Simulated payment is unavailable/
    );
});