import { useEffect, useMemo, useRef, useState } from "react";
import {
    Ticket,
    Film,
    MapPin,
    CalendarDays,
    Clock,
    Armchair,
    CheckCircle,
    Copy,
    Check,
    Printer,
    ShieldCheck,
    XCircle,
    QrCode
} from "lucide-react";

import { generateQrSvgDataUrl } from "../utils/qrCodeGenerator";
import "./DigitalTicket.css";

function formatCheckInTime(isoString) {
    if (!isoString) {
        return "";
    }
    const parsed = Date.parse(isoString);
    if (!Number.isFinite(parsed)) {
        return "";
    }
    return new Date(parsed).toLocaleString("en-LK", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Colombo"
    });
}

function getCheckInBadgeMeta(ticketData) {
    if (ticketData.bookingStatus === "cancelled") {
        return {
            statusKey: "cancelled",
            label: "Cancelled",
            detail: "Ticket is no longer valid for admission"
        };
    }

    if (ticketData.checkInStatus === "checked_in") {
        const formattedTime = formatCheckInTime(ticketData.checkedInAt);
        return {
            statusKey: "checked-in",
            label: "Checked In",
            detail: formattedTime ? `Checked in at ${formattedTime}` : "Admitted at entrance"
        };
    }

    return {
        statusKey: "ready",
        label: "Ready for Entry",
        detail: "Present this QR code at the cinema entrance"
    };
}

function DigitalTicket({ confirmation, ticket }) {
    const ticketData = confirmation || ticket;
    const [copied, setCopied] = useState(false);
    const copyTimerRef = useRef(null);

    useEffect(() => {
        return () => {
            if (copyTimerRef.current) {
                clearTimeout(copyTimerRef.current);
            }
        };
    }, []);

    const qrPayload = ticketData?.qrToken || ticketData?.bookingReference || "";

    const qrDataUrl = useMemo(() => {
        if (!qrPayload) {
            return "";
        }
        try {
            return generateQrSvgDataUrl(qrPayload);
        } catch {
            return "";
        }
    }, [qrPayload]);

    if (!ticketData) {
        return null;
    }

    const isDemo =
        ticketData.simulated === true ||
        (typeof ticketData.bookingReference === "string" &&
            ticketData.bookingReference.startsWith("CG-DEMO-"));

    const showDate = new Date(
        ticketData.startTime
    ).toLocaleDateString("en-LK", {
        dateStyle: "full",
        timeZone: "Asia/Colombo"
    });

    const showTime = new Date(
        ticketData.startTime
    ).toLocaleTimeString("en-LK", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Colombo"
    });

    const formattedAmount = new Intl.NumberFormat("en-LK", {
        style: "currency",
        currency: ticketData.currency || "LKR"
    }).format(ticketData.totalAmount);

    const checkInBadge = getCheckInBadgeMeta(ticketData);

    async function handleCopyReference() {
        const reference = ticketData.bookingReference;
        if (!reference) {
            return;
        }

        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(reference);
            } else {
                const textarea = document.createElement("textarea");
                textarea.value = reference;
                textarea.setAttribute("readonly", "");
                textarea.style.position = "absolute";
                textarea.style.left = "-9999px";
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand("copy");
                document.body.removeChild(textarea);
            }

            setCopied(true);
            if (copyTimerRef.current) {
                clearTimeout(copyTimerRef.current);
            }
            copyTimerRef.current = setTimeout(() => {
                setCopied(false);
            }, 2000);
        } catch {
            setCopied(false);
        }
    }

    function handlePrintTicket() {
        if (typeof window !== "undefined" && typeof window.print === "function") {
            window.print();
        }
    }

    return (
        <article className="bk-ticket">
            <header className="bk-ticket-header">
                <div className="bk-ticket-brand">
                    <Ticket size={28} />
                    <h2>CineGo</h2>
                </div>

                <span className="bk-ticket-badge">
                    {isDemo ? "DEMO TICKET" : "DIGITAL TICKET"}
                </span>
            </header>

            <div className="bk-ticket-body">
                <div className="bk-ticket-movie">
                    <Film size={36} />

                    <div>
                        <h2>{ticketData.movie.title}</h2>
                        <p>
                            {ticketData.movie.language}
                            {" | "}
                            {ticketData.movie.duration} min
                        </p>
                    </div>
                </div>

                <div
                    className={`bk-ticket-checkin bk-ticket-checkin-${checkInBadge.statusKey}`}
                    role="status"
                >
                    <div className="bk-ticket-checkin-label">
                        {checkInBadge.statusKey === "cancelled" ? (
                            <XCircle size={18} />
                        ) : checkInBadge.statusKey === "checked-in" ? (
                            <CheckCircle size={18} />
                        ) : (
                            <ShieldCheck size={18} />
                        )}
                        <strong>{checkInBadge.label}</strong>
                    </div>
                    <span>{checkInBadge.detail}</span>
                </div>

                <div className="bk-ticket-details">
                    <div className="bk-ticket-detail">
                        <MapPin size={20} />
                        <div>
                            <small>Cinema & Hall</small>
                            <strong>
                                {ticketData.cinema.name}
                            </strong>
                            <p>
                                {ticketData.hall.name}
                                {" | "}
                                {ticketData.hall.screenType}
                            </p>
                        </div>
                    </div>

                    <div className="bk-ticket-detail">
                        <CalendarDays size={20} />
                        <div>
                            <small>Date</small>
                            <strong>{showDate}</strong>
                        </div>
                    </div>

                    <div className="bk-ticket-detail">
                        <Clock size={20} />
                        <div>
                            <small>Showtime</small>
                            <strong>{showTime}</strong>
                        </div>
                    </div>

                    <div className="bk-ticket-detail">
                        <Armchair size={20} />
                        <div>
                            <small>Selected Seats</small>

                            <div className="bk-ticket-seats">
                                {ticketData.selectedSeats.map(
                                    (seat) => (
                                        <span key={seat._id || `${seat.row}${seat.seatNumber}`}>
                                            {seat.row}
                                            {seat.seatNumber}
                                        </span>
                                    )
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bk-ticket-payment">
                    <div>
                        <small>
                            {isDemo ? "Total Paid (Simulated)" : "Total Paid"}
                        </small>
                        <h2>{formattedAmount}</h2>
                    </div>

                    <span>
                        <CheckCircle size={18} />
                        {isDemo ? "Demo Paid" : "Paid"}
                    </span>
                </div>
            </div>

            <footer className="bk-ticket-footer">
                {qrDataUrl && (
                    <div className="bk-ticket-qr-section">
                        <div className="bk-ticket-qr-frame">
                            <img
                                src={qrDataUrl}
                                alt={`QR code for booking ${ticketData.bookingReference}`}
                                className="bk-ticket-qr-image"
                            />
                        </div>
                        <span className="bk-ticket-qr-caption">
                            <QrCode size={14} />
                            Scan at cinema entrance
                        </span>
                    </div>
                )}

                <small>Booking Reference</small>

                <strong className="bk-ticket-ref">
                    {ticketData.bookingReference}
                </strong>

                {ticketData.transactionId && (
                    <>
                        <small>Transaction ID</small>
                        <p>{ticketData.transactionId}</p>
                    </>
                )}

                <div className="bk-ticket-actions">
                    <button
                        type="button"
                        className="bk-ticket-action-btn"
                        onClick={handleCopyReference}
                    >
                        {copied ? <Check size={16} /> : <Copy size={16} />}
                        {copied ? "Copied!" : "Copy Reference"}
                    </button>

                    <button
                        type="button"
                        className="bk-ticket-action-btn bk-ticket-action-primary"
                        onClick={handlePrintTicket}
                    >
                        <Printer size={16} />
                        Print / Save Ticket
                    </button>
                </div>

                {isDemo && (
                    <div className="bk-ticket-disclaimer">
                        Demonstration only. Not valid for cinema
                        admission. No real payment was processed.
                    </div>
                )}
            </footer>
        </article>
    );
}

export default DigitalTicket;
