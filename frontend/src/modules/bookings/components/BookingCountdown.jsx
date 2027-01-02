import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

import {
    getRemainingBookingSeconds,
    formatBookingCountdown
} from "../utils/bookingExpiry";

import "./BookingCountdown.css";

function BookingCountdown({ booking }) {
    const [now, setNow] = useState(Date.now);

    const isPending =
        booking?.simulated === false &&
        booking?.bookingStatus === "pending" &&
        booking?.paymentStatus === "pending" &&
        !booking?.deletedAt;

    useEffect(() => {
        if (!isPending) return;

        setNow(Date.now());

        const timer = setInterval(() => {
            setNow(Date.now());
        }, 1000);

        return () => clearInterval(timer);
    }, [isPending, booking?.expiresAt]);

    if (!isPending) return null;

    const remaining = getRemainingBookingSeconds(
        booking,
        now
    );

    const status =
        remaining === 0
            ? "expired"
            : remaining <= 60
                ? "critical"
                : remaining <= 300
                    ? "warning"
                    : "normal";

    return (
        <span
            className={`booking-countdown ${status}`}
            aria-label="Booking time remaining"
        >
            <Clock size={14} aria-hidden="true" />

            {remaining === 0
                ? "Expired"
                : formatBookingCountdown(remaining)}
        </span>
    );
}

export default BookingCountdown;