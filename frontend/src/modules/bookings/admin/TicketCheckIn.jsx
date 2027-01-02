import { useCallback, useEffect, useRef, useState } from "react";
import {
    QrCode,
    Camera,
    CameraOff,
    Keyboard,
    CheckCircle2,
    AlertTriangle,
    XCircle,
    Ticket,
    Clock,
    Trash2,
    RotateCcw
} from "lucide-react";

import {
    parseTicketScanInput,
    verifyTicket,
    checkInTicket
} from "../services/ticketCheckInService.js";

import "./TicketCheckIn.css";

const MAX_LOG_ENTRIES = 25;
const SCAN_DEBOUNCE_MS = 3000;

const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-LK", {
        style: "currency",
        currency: "LKR"
    }).format(Number(amount) || 0);

const formatDateTime = (value) => {
    if (!value) return "N/A";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "N/A";
    return date.toLocaleString("en-LK", {
        timeZone: "Asia/Colombo",
        dateStyle: "medium",
        timeStyle: "short"
    });
};

const formatSeats = (seats) => {
    if (!Array.isArray(seats) || seats.length === 0) {
        return "N/A";
    }

    return seats
        .map((seat) => {
            if (typeof seat === "string") return seat;
            if (seat && typeof seat === "object") {
                if (seat.label) return seat.label;
                if (seat.row !== undefined && seat.seatNumber !== undefined) {
                    return `${seat.row}${seat.seatNumber}`;
                }
            }
            return String(seat);
        })
        .join(", ");
};

function getVerificationVisualState(result) {
    if (!result) return null;

    const ticket = result.ticket;
    const isAlreadyCheckedIn =
        ticket?.checkInStatus === "checked_in" ||
        (typeof result.reason === "string" &&
            result.reason.toLowerCase().includes("already checked in"));

    if (result.valid && result.canCheckIn) {
        return {
            variant: "valid",
            title: "Valid - Ready for Entry",
            subtitle:
                result.message ||
                "Ticket verified. Confirm check-in to grant hall entry.",
            icon: CheckCircle2
        };
    }

    if (isAlreadyCheckedIn) {
        const checkedInText = ticket?.checkedInAt
            ? `Checked in at ${formatDateTime(ticket.checkedInAt)}`
            : result.reason || result.message || "This ticket has already been used.";

        return {
            variant: "checked-in",
            title: "Already Checked In",
            subtitle: checkedInText,
            icon: AlertTriangle
        };
    }

    return {
        variant: "invalid",
        title: "Invalid / Cancelled",
        subtitle:
            result.reason ||
            result.message ||
            "This ticket is not eligible for check-in.",
        icon: XCircle
    };
}

export default function TicketCheckIn() {
    const [inputMode, setInputMode] = useState("manual");
    const [rawInput, setRawInput] = useState("");
    const [lastPayload, setLastPayload] = useState(null);

    const [verifying, setVerifying] = useState(false);
    const [checkingIn, setCheckingIn] = useState(false);
    const [error, setError] = useState("");
    const [actionFeedback, setActionFeedback] = useState("");

    const [verification, setVerification] = useState(null);
    const [recentLog, setRecentLog] = useState([]);

    const [cameraActive, setCameraActive] = useState(false);
    const [cameraError, setCameraError] = useState("");

    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const scanTimerRef = useRef(null);
    const lastScanRef = useRef({ value: "", timestamp: 0 });
    const verifyingRef = useRef(false);
    const manualInputRef = useRef(null);

    const appendLogEntry = useCallback((entry) => {
        setRecentLog((prev) => [
            {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                timestamp: new Date().toISOString(),
                ...entry
            },
            ...prev
        ].slice(0, MAX_LOG_ENTRIES));
    }, []);

    const stopCamera = useCallback(() => {
        if (scanTimerRef.current) {
            window.clearTimeout(scanTimerRef.current);
            scanTimerRef.current = null;
        }

        if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        }

        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }

        setCameraActive(false);
    }, []);

    useEffect(() => {
        return () => {
            stopCamera();
        };
    }, [stopCamera]);

    const runVerification = useCallback(
        async (inputValue) => {
            if (verifyingRef.current) return;

            setError("");
            setActionFeedback("");

            let parsedPayload;
            try {
                parsedPayload = parseTicketScanInput(inputValue);
            } catch (parseErr) {
                setError(parseErr.message);
                return;
            }

            verifyingRef.current = true;
            setVerifying(true);
            setLastPayload(parsedPayload);

            try {
                const response = await verifyTicket(parsedPayload);
                const data = response?.data || {};
                const result = {
                    valid: Boolean(data.valid),
                    canCheckIn: Boolean(data.canCheckIn),
                    reason: data.reason || "",
                    message: response?.message || "",
                    ticket: data.ticket || null
                };

                setVerification(result);

                const ticket = result.ticket;
                const reference =
                    ticket?.bookingReference ||
                    parsedPayload.bookingReference ||
                    parsedPayload.qrToken;

                let logStatus = "invalid";
                let logLabel = "Invalid";

                if (result.valid && result.canCheckIn) {
                    logStatus = "verified";
                    logLabel = "Verified";
                } else if (
                    ticket?.checkInStatus === "checked_in" ||
                    result.reason.toLowerCase().includes("already checked in")
                ) {
                    logStatus = "already-checked-in";
                    logLabel = "Already Checked In";
                }

                appendLogEntry({
                    reference,
                    movieTitle: ticket?.movieTitle || "Unknown Movie",
                    seats: ticket?.seats ? formatSeats(ticket.seats) : "",
                    status: logStatus,
                    statusLabel: logLabel
                });
            } catch (err) {
                const ticketFromError = err?.data?.ticket || null;
                if (ticketFromError) {
                    setVerification({
                        valid: false,
                        canCheckIn: false,
                        reason: err.message,
                        message: err.message,
                        ticket: ticketFromError
                    });
                } else {
                    setVerification(null);
                }

                setError(err.message || "Unable to verify ticket.");

                appendLogEntry({
                    reference:
                        ticketFromError?.bookingReference ||
                        parsedPayload.bookingReference ||
                        parsedPayload.qrToken,
                    movieTitle: ticketFromError?.movieTitle || "Verification Failed",
                    seats: ticketFromError?.seats
                        ? formatSeats(ticketFromError.seats)
                        : "",
                    status: "invalid",
                    statusLabel: "Invalid"
                });
            } finally {
                verifyingRef.current = false;
                setVerifying(false);
            }
        },
        [appendLogEntry]
    );

    const startCamera = useCallback(async () => {
        setCameraError("");

        if (typeof window === "undefined" || !("BarcodeDetector" in window)) {
            setCameraError(
                "Live camera QR scanning is not supported in this browser (BarcodeDetector API unavailable). Please use Manual Entry or a USB barcode scanner."
            );
            return;
        }

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setCameraError(
                "Camera access is unavailable in this browser or context (HTTPS required). Please use Manual Entry."
            );
            return;
        }

        let detector;
        try {
            detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        } catch {
            setCameraError(
                "QR code detection could not be initialized on this device. Please use Manual Entry."
            );
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: "environment" },
                audio: false
            });

            streamRef.current = stream;
            setCameraActive(true);

            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                await videoRef.current.play();
            }

            const scanFrame = async () => {
                if (!streamRef.current || !videoRef.current) return;

                try {
                    if (videoRef.current.readyState >= 2) {
                        const barcodes = await detector.detect(videoRef.current);
                        const match = barcodes.find(
                            (code) => typeof code.rawValue === "string" && code.rawValue.trim()
                        );

                        if (match) {
                            const scannedValue = match.rawValue.trim();
                            const now = Date.now();
                            const isDuplicate =
                                lastScanRef.current.value === scannedValue &&
                                now - lastScanRef.current.timestamp < SCAN_DEBOUNCE_MS;

                            if (!isDuplicate && !verifyingRef.current) {
                                lastScanRef.current = {
                                    value: scannedValue,
                                    timestamp: now
                                };
                                setRawInput(scannedValue);
                                await runVerification(scannedValue);
                            }
                        }
                    }
                } catch {
                    // Ignore transient frame decode errors and continue scanning
                }

                if (streamRef.current) {
                    scanTimerRef.current = window.setTimeout(scanFrame, 250);
                }
            };

            scanTimerRef.current = window.setTimeout(scanFrame, 250);
        } catch (err) {
            stopCamera();
            if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
                setCameraError(
                    "Camera permission was denied. Allow camera access in your browser settings or switch to Manual Entry."
                );
            } else if (err?.name === "NotFoundError") {
                setCameraError(
                    "No camera device was found. Please switch to Manual Entry or use a USB barcode scanner."
                );
            } else {
                setCameraError(
                    "Unable to start camera scanner. Please switch to Manual Entry."
                );
            }
        }
    }, [runVerification, stopCamera]);

    function handleModeChange(mode) {
        if (mode === inputMode) return;
        setInputMode(mode);
        setCameraError("");

        if (mode === "manual") {
            stopCamera();
            window.setTimeout(() => manualInputRef.current?.focus(), 0);
        }
    }

    async function handleManualSubmit(event) {
        event.preventDefault();
        await runVerification(rawInput);
    }

    async function handleConfirmCheckIn() {
        if (checkingIn || !verification?.canCheckIn) return;

        const payload =
            lastPayload ||
            (verification.ticket?.bookingReference
                ? { bookingReference: verification.ticket.bookingReference }
                : null);

        if (!payload) return;

        setCheckingIn(true);
        setError("");
        setActionFeedback("");

        try {
            const response = await checkInTicket(payload);
            const updatedTicket = response?.data?.ticket || {
                ...verification.ticket,
                checkInStatus: "checked_in",
                checkedInAt: new Date().toISOString()
            };

            setVerification({
                valid: true,
                canCheckIn: false,
                reason: "Already checked in",
                message: response?.message || "Ticket checked in successfully.",
                ticket: updatedTicket
            });

            setActionFeedback(
                response?.message ||
                    `Ticket ${updatedTicket.bookingReference} checked in successfully.`
            );

            appendLogEntry({
                reference: updatedTicket.bookingReference,
                movieTitle: updatedTicket.movieTitle || "Movie Ticket",
                seats: formatSeats(updatedTicket.seats),
                status: "checked-in",
                statusLabel: "Checked In"
            });
        } catch (err) {
            setError(err.message || "Unable to complete check-in.");

            if (err?.status === 409 && err?.data?.ticket) {
                setVerification({
                    valid: false,
                    canCheckIn: false,
                    reason: err.message,
                    message: err.message,
                    ticket: err.data.ticket
                });
            }
        } finally {
            setCheckingIn(false);
        }
    }

    function handleReset() {
        setRawInput("");
        setLastPayload(null);
        setVerification(null);
        setError("");
        setActionFeedback("");
        if (inputMode === "manual") {
            manualInputRef.current?.focus();
        }
    }

    const visualState = getVerificationVisualState(verification);
    const ticket = verification?.ticket || null;
    const StatusIcon = visualState?.icon || Ticket;

    return (
        <section className="tci-page">
            <header className="tci-header">
                <div>
                    <h1>
                        <QrCode size={26} />
                        Ticket Check-In &amp; Verification
                    </h1>
                    <p>
                        Scan customer QR tickets or enter a booking reference to verify
                        and confirm cinema entry.
                    </p>
                </div>

                <div className="tci-mode-tabs" role="tablist" aria-label="Scanner input mode">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={inputMode === "manual"}
                        className={`tci-mode-tab ${inputMode === "manual" ? "active" : ""}`}
                        onClick={() => handleModeChange("manual")}
                    >
                        <Keyboard size={16} />
                        Manual / USB Scanner
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={inputMode === "camera"}
                        className={`tci-mode-tab ${inputMode === "camera" ? "active" : ""}`}
                        onClick={() => handleModeChange("camera")}
                    >
                        <Camera size={16} />
                        Live Camera QR
                    </button>
                </div>
            </header>

            <div className="tci-grid">
                <div className="tci-panel">
                    <div className="tci-panel-header">
                        <h2>
                            {inputMode === "camera" ? (
                                <>
                                    <Camera size={18} />
                                    Live Camera Scanner
                                </>
                            ) : (
                                <>
                                    <Keyboard size={18} />
                                    Manual Entry / USB Barcode Scanner
                                </>
                            )}
                        </h2>

                        {(rawInput || verification) && (
                            <button
                                type="button"
                                className="tci-secondary-button"
                                onClick={handleReset}
                                disabled={verifying || checkingIn}
                            >
                                <RotateCcw size={15} />
                                Clear
                            </button>
                        )}
                    </div>

                    {inputMode === "manual" ? (
                        <form className="tci-form" onSubmit={handleManualSubmit}>
                            <div>
                                <label
                                    htmlFor="tci-ticket-input"
                                    className="tci-field-label"
                                >
                                    QR Token or Booking Reference
                                </label>
                                <div className="tci-input-row">
                                    <input
                                        ref={manualInputRef}
                                        id="tci-ticket-input"
                                        type="text"
                                        className="tci-input"
                                        placeholder="e.g. CINEGO.CG-20260401-ABC123.sig or CG-20260401-ABC123"
                                        value={rawInput}
                                        onChange={(e) => setRawInput(e.target.value)}
                                        autoComplete="off"
                                        autoFocus
                                        disabled={verifying || checkingIn}
                                    />
                                    <button
                                        type="submit"
                                        className="tci-button"
                                        disabled={verifying || checkingIn || !rawInput.trim()}
                                    >
                                        {verifying ? "Verifying..." : "Verify Ticket"}
                                    </button>
                                </div>
                            </div>

                            <p className="tci-input-hint">
                                Tip: Focus this field when using a handheld USB QR/barcode
                                scanner — pressing Enter submits automatically.
                            </p>
                        </form>
                    ) : (
                        <div className="tci-scanner-box">
                            <div className="tci-camera-viewport">
                                <video
                                    ref={videoRef}
                                    className={`tci-camera-video ${cameraActive ? "" : "is-hidden"}`}
                                    playsInline
                                    muted
                                />
                                {cameraActive ? (
                                    <div
                                        className="tci-camera-reticle"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <div className="tci-camera-placeholder">
                                        <Camera size={36} />
                                        <span>
                                            Start the camera and align the customer&apos;s
                                            QR ticket inside the frame.
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div className="tci-camera-controls">
                                {!cameraActive ? (
                                    <button
                                        type="button"
                                        className="tci-button"
                                        onClick={startCamera}
                                    >
                                        <Camera size={16} />
                                        Start Camera Scanner
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        className="tci-secondary-button"
                                        onClick={stopCamera}
                                    >
                                        <CameraOff size={16} />
                                        Stop Camera
                                    </button>
                                )}

                                <button
                                    type="button"
                                    className="tci-secondary-button"
                                    onClick={() => handleModeChange("manual")}
                                >
                                    <Keyboard size={16} />
                                    Switch to Manual Entry
                                </button>
                            </div>

                            {cameraError && (
                                <div className="tci-alert warning" role="alert">
                                    <AlertTriangle size={18} />
                                    <span>{cameraError}</span>
                                </div>
                            )}
                        </div>
                    )}

                    {actionFeedback && (
                        <div
                            className="tci-alert success"
                            role="status"
                            style={{ marginTop: 14 }}
                        >
                            <CheckCircle2 size={18} />
                            <span>{actionFeedback}</span>
                        </div>
                    )}

                    {error && (
                        <div
                            className="tci-alert error"
                            role="alert"
                            style={{ marginTop: 14 }}
                        >
                            <XCircle size={18} />
                            <span>{error}</span>
                        </div>
                    )}
                </div>

                <div className="tci-panel">
                    <div className="tci-panel-header">
                        <h2>
                            <Ticket size={18} />
                            Verification Result
                        </h2>
                    </div>

                    {!verification ? (
                        <div className="tci-empty-state">
                            <QrCode size={40} />
                            <p>
                                Scan a QR code or submit a booking reference to inspect
                                ticket validity and check in guests.
                            </p>
                        </div>
                    ) : (
                        <div>
                            <div
                                className={`tci-status-banner ${visualState.variant}`}
                                role="status"
                            >
                                <StatusIcon size={22} />
                                <div>
                                    <strong>{visualState.title}</strong>
                                    <span>{visualState.subtitle}</span>
                                </div>
                            </div>

                            {ticket && (
                                <>
                                    <div className="tci-ticket-details">
                                        <div className="tci-detail-item">
                                            <span className="tci-detail-label">
                                                Booking Reference
                                            </span>
                                            <span className="tci-detail-value">
                                                {ticket.bookingReference || "N/A"}
                                            </span>
                                        </div>

                                        <div className="tci-detail-item">
                                            <span className="tci-detail-label">
                                                Total Amount
                                            </span>
                                            <span className="tci-detail-value">
                                                {formatCurrency(ticket.totalAmount)}
                                            </span>
                                        </div>

                                        <div className="tci-detail-item full">
                                            <span className="tci-detail-label">
                                                Movie
                                            </span>
                                            <span className="tci-detail-value">
                                                {ticket.movieTitle || "N/A"}
                                            </span>
                                        </div>

                                        <div className="tci-detail-item">
                                            <span className="tci-detail-label">
                                                Cinema
                                            </span>
                                            <span className="tci-detail-value">
                                                {ticket.cinemaName || "N/A"}
                                            </span>
                                        </div>

                                        <div className="tci-detail-item">
                                            <span className="tci-detail-label">
                                                Hall
                                            </span>
                                            <span className="tci-detail-value">
                                                {ticket.hallName || "N/A"}
                                            </span>
                                        </div>

                                        <div className="tci-detail-item">
                                            <span className="tci-detail-label">
                                                Showtime
                                            </span>
                                            <span className="tci-detail-value">
                                                {formatDateTime(ticket.startTime)}
                                            </span>
                                        </div>

                                        <div className="tci-detail-item">
                                            <span className="tci-detail-label">
                                                Seats
                                            </span>
                                            <span className="tci-detail-value">
                                                {formatSeats(ticket.seats)}
                                            </span>
                                        </div>

                                        <div className="tci-detail-item">
                                            <span className="tci-detail-label">
                                                Customer
                                            </span>
                                            <span className="tci-detail-value">
                                                {ticket.customerName || "N/A"}
                                            </span>
                                        </div>

                                        <div className="tci-detail-item">
                                            <span className="tci-detail-label">
                                                Email
                                            </span>
                                            <span className="tci-detail-value">
                                                {ticket.customerEmail || "N/A"}
                                            </span>
                                        </div>

                                        {ticket.checkedInAt && (
                                            <div className="tci-detail-item full">
                                                <span className="tci-detail-label">
                                                    Checked In At
                                                </span>
                                                <span className="tci-detail-value">
                                                    {formatDateTime(ticket.checkedInAt)}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="tci-pill-row">
                                        {ticket.bookingStatus && (
                                            <span
                                                className={`tci-pill ${ticket.bookingStatus}`}
                                            >
                                                Booking: {ticket.bookingStatus}
                                            </span>
                                        )}
                                        {ticket.paymentStatus && (
                                            <span
                                                className={`tci-pill ${ticket.paymentStatus}`}
                                            >
                                                Payment: {ticket.paymentStatus}
                                            </span>
                                        )}
                                        {ticket.checkInStatus && (
                                            <span
                                                className={`tci-pill ${ticket.checkInStatus}`}
                                            >
                                                {ticket.checkInStatus === "checked_in"
                                                    ? "Checked In"
                                                    : "Not Checked In"}
                                            </span>
                                        )}
                                    </div>
                                </>
                            )}

                            {verification.canCheckIn && (
                                <button
                                    type="button"
                                    className="tci-checkin-button"
                                    onClick={handleConfirmCheckIn}
                                    disabled={checkingIn}
                                >
                                    <CheckCircle2 size={18} />
                                    {checkingIn
                                        ? "Confirming Check-In..."
                                        : "Confirm Check-In"}
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>

            <div className="tci-panel">
                <div className="tci-panel-header">
                    <h2>
                        <Clock size={18} />
                        Recent Check-Ins Log
                    </h2>

                    {recentLog.length > 0 && (
                        <button
                            type="button"
                            className="tci-secondary-button"
                            onClick={() => setRecentLog([])}
                        >
                            <Trash2 size={15} />
                            Clear Log
                        </button>
                    )}
                </div>

                {recentLog.length === 0 ? (
                    <p className="tci-input-hint">
                        No tickets verified in this session yet.
                    </p>
                ) : (
                    <div className="tci-log-list">
                        {recentLog.map((entry) => (
                            <div className="tci-log-item" key={entry.id}>
                                <div className="tci-log-main">
                                    <strong>{entry.reference}</strong>
                                    <span>
                                        {entry.movieTitle}
                                        {entry.seats ? ` • Seats: ${entry.seats}` : ""}
                                    </span>
                                </div>
                                <div className="tci-log-meta">
                                    <span
                                        className={`tci-log-badge ${entry.status}`}
                                    >
                                        {entry.statusLabel}
                                    </span>
                                    <span className="tci-log-time">
                                        {formatDateTime(entry.timestamp)}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}
