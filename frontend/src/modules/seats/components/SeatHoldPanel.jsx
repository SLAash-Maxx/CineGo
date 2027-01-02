import { useEffect, useRef, useState } from "react";

import {
    Clock,
    Lock,
    AlertCircle,
    LoaderCircle,
    X
} from "lucide-react";

import {
    fetchActiveSeatHold,
    holdSeats,
    releaseSeats
} from "../services/seatApi";

import {
    getRemainingSeconds,
    formatHoldCountdown,
    validateHoldResponse
} from "../utils/seatHoldTimer";

import { getSeatExpiryFeedback } from "../utils/seatExpiryFeedback.js";
import "./SeatHoldPanel.css";

function SeatHoldPanel({
    recoverHold = false,
    showtimeId,
    selectedIds,
    disabled = false,
    onHoldChange,
    onBusyChange,
    onRefresh
}) {
    const [hold, setHold] = useState(null);

    const [remaining, setRemaining] =
        useState(0);

    const [busy, setBusy] =
        useState(false);

    const [error, setError] =
        useState("");

    const [message, setMessage] =
        useState("");

    const [recovering, setRecovering] = useState(recoverHold);
    const [recoveryFailed, setRecoveryFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    const requestLock = useRef(false);

    const mounted = useRef(true);

    const expiryHandled = useRef(false);

    useEffect(() => {
        mounted.current = true;

        return () => {
            mounted.current = false;
        };
    }, []);

    useEffect(() => {
        if (!hold) {
            return;
        }

        function updateTimer() {
            const seconds = getRemainingSeconds(
                hold.expiresAt
            );

            setRemaining(seconds);

            if (
                seconds === 0 &&
                !expiryHandled.current
            ) {
                expiryHandled.current = true;

                setHold(null);
                setError("");

                setMessage(
                    "Your seat hold has expired. Please select seats again."
                );

                onHoldChange(null);
                onRefresh();
            }
        }

        const interval = setInterval(
            updateTimer,
            1000
        );

        function handleVisibilityChange() {
            if (document.visibilityState === "visible") {
                updateTimer();
            }
        }

        document.addEventListener(
            "visibilitychange",
            handleVisibilityChange
        );

        window.addEventListener("focus", updateTimer);

        return () => {
            clearInterval(interval);

            document.removeEventListener(
                "visibilitychange",
                handleVisibilityChange
            );

            window.removeEventListener(
                "focus",
                updateTimer
            );
        };
    }, [hold, onHoldChange, onRefresh]);

    useEffect(() => {
        if (!recoverHold) return;
        const controller = new AbortController();
        const { signal } = controller;

        async function restore() {
            try {
                const result = await fetchActiveSeatHold(showtimeId, signal);
                if (signal.aborted) return;
                if (result?.success === true && result.data === null) return;

                const restored = validateHoldResponse(
                    result, showtimeId, result?.data?.seatIds
                );
                expiryHandled.current = false;
                setRemaining(getRemainingSeconds(restored.expiresAt));
                setHold(restored);
                onHoldChange(restored);
                onRefresh();
            } catch {
                if (!signal.aborted) setRecoveryFailed(true);
            } finally {
                if (!signal.aborted) setRecovering(false);
            }
        }

        restore();
        return () => controller.abort();
    }, [recoverHold, showtimeId, attempt, onHoldChange, onRefresh]);

    async function handleHold() {
        if (
            requestLock.current ||
            disabled ||
            hold ||
            selectedIds.length === 0
        ) {
            return;
        }

        requestLock.current = true;

        setBusy(true);
        onBusyChange(true);

        setError("");
        setMessage("");

        const requestedIds = [...selectedIds];

        try {
            const response = await holdSeats(
                showtimeId,
                requestedIds
            );

            if (!mounted.current) {
                return;
            }

            const validatedHold =
                validateHoldResponse(
                    response,
                    showtimeId,
                    requestedIds
                );

            expiryHandled.current = false;

            setRemaining(
                getRemainingSeconds(
                    validatedHold.expiresAt
                )
            );

            setHold(validatedHold);

            onHoldChange(validatedHold);

            setMessage(
                "Your selected seats are temporarily reserved."
            );

            onRefresh();

        } catch (requestError) {
            if (!mounted.current) {
                return;
            }

            const status =
                requestError.response?.status;

            const backendMessage =
                requestError.response?.data?.message;

            if (status === 401) {
                setError(
                    "Please log in to reserve seats."
                );
            } else if (status === 403) {
                setError(
                    "You do not have permission to reserve seats."
                );
            } else if (status === 409) {
                setError(
                    "One or more seats are no longer available."
                );
            } else if (status === 503) {
                setError(
                    backendMessage ||
                    "Seat reservation is temporarily unavailable."
                );
            } else {
                setError(
                    backendMessage ||
                    requestError.message ||
                    "Unable to reserve seats."
                );
            }

            onRefresh();

        } finally {
            requestLock.current = false;

            if (mounted.current) {
                setBusy(false);
                onBusyChange(false);
            }
        }
    }

    async function handleRelease() {
        if (
            requestLock.current ||
            !hold
        ) {
            return;
        }

        requestLock.current = true;

        setBusy(true);
        onBusyChange(true);

        setError("");
        setMessage("");

        try {
            const response = await releaseSeats(
                showtimeId,
                hold.seatIds
            );

            if (
                !mounted.current ||
                expiryHandled.current
            ) {
                return;
            }

            if (
                response?.success !== true ||
                response.data?.showtimeId?.toLowerCase() !==
                    showtimeId.toLowerCase() ||
                response.data?.releasedSeats !==
                    hold.seatIds.length
            ) {
                throw new Error(
                    "Not all seats were released. Please refresh availability."
                );
            }

            setHold(null);

            setRemaining(0);

            onHoldChange(null);

            setMessage(
                "Your reserved seats have been released."
            );

            onRefresh();

        } catch (requestError) {
            if (
                mounted.current &&
                !expiryHandled.current
            ) {
                setError(
                    requestError.response?.data?.message ||
                    requestError.message ||
                    "Unable to release seats."
                );

                onRefresh();
            }

        } finally {
            requestLock.current = false;

            if (mounted.current) {
                setBusy(false);
                onBusyChange(false);
            }
        }
    }

    const feedback = getSeatExpiryFeedback(remaining);

    return (
        <section
            className="seat-hold-panel"
            aria-label="Seat reservation"
        >
            {recovering && <p role="status">Checking your reservation...</p>}
            {recoveryFailed && (
                <div role="alert" className="seat-hold-error">
                    Unable to check your reservation.
                    <button type="button" onClick={() => {
                        setRecoveryFailed(false);
                        setRecovering(true);
                        setAttempt(value => value + 1);
                    }}>
                        Retry
                    </button>
                </div>
            )}
            {error && (
                <div
                    className="seat-hold-error"
                    role="alert"
                >
                    <AlertCircle size={18} />

                    <span>{error}</span>
                </div>
            )}

            {message && (
                <p
                    className="seat-hold-message"
                    role="status"
                >
                    {message}
                </p>
            )}

            {hold ? (
                <>
                    <div
                        className={
                            remaining <= 60
                                ? "seat-hold-timer seat-hold-warning"
                                : "seat-hold-timer"
                        }
                    >
                        <Clock size={22} />

                        <div>
                            <span>Time remaining</span>

                            <strong role="timer">
                                {formatHoldCountdown(
                                    remaining
                                )}
                            </strong>
                        </div>

                    </div>

                    {feedback.message && (
                        <p
                            role={
                                feedback.level === "urgent"
                                    ? "alert"
                                    : "status"
                            }
                            className="seat-hold-message"
                            style={{
                                color: feedback.level === "urgent"
                                    ? "#fca5a5"
                                    : "#fbbf24",
                                fontWeight: 600
                            }}
                        >
                            {feedback.message}
                        </p>
                    )}

                    <button
                        type="button"
                        className="seat-release-button"
                        disabled={busy}
                        onClick={handleRelease}
                    >
                        <X size={18} />

                        {busy
                            ? "Releasing..."
                            : "Cancel Reservation"}
                    </button>
                </>
            ) : (
                <button
                    type="button"
                    className="seat-hold-button"
                    disabled={
                        disabled ||
                        busy ||
                        recovering || recoveryFailed ||
                        selectedIds.length === 0
                    }
                    onClick={handleHold}
                >
                    {busy ? (
                        <LoaderCircle
                            size={18}
                            className="cs-spinner"
                        />
                    ) : (
                        <Lock size={18} />
                    )}

                    {busy
                        ? "Reserving..."
                        : "Hold Selected Seats"}
                </button>
            )}

        </section>
    );
}

export default SeatHoldPanel;