import {
    useEffect,
    useState,
    useCallback,
    useContext,
    useRef
} from "react";

import { AuthContext } from "../../../context/authContext";
import SeatHoldPanel from "../components/SeatHoldPanel";
import { buildSeatCheckoutState } from "../utils/seatCheckout.js";

import {
    Link,
    useLocation,
    useNavigate,
    useParams,
    useSearchParams
} from "react-router-dom";

import {
    Armchair,
    ArrowLeft,
    ArrowRight,
    RefreshCw,
    Ticket,
    AlertCircle,
    Film,
    MapPin,
    CalendarDays,
    Clock
} from "lucide-react";

import api from "../../../services/api";

import {
    isValidObjectId,
    isSeatSelectable,
    toggleSeatSelection,
    reconcileSeatSelection,
    getSelectedSeats,
    getSeatLabel
} from "../utils/seatSelection";

import { groupSeatsByRow } from "../utils/seatLayout";

import {
    subscribeToSeatAvailability
} from "../services/seatSocket";

import {
    calculateSeatTotal,
    formatSeatCurrency
} from "../utils/seatPricing";

import "./SeatSelection.css";

const LEGEND = [
    ["available", "Available"],
    ["selected", "Selected"],
    ["booked", "Booked"],
    ["held", "Held"],
    ["unavailable", "Unavailable"]
];

function getSeatState(seat, selectedIds) {
    if (seat.status !== "active") {
        return "unavailable";
    }

    if (seat.availability === "booked") {
        return "booked";
    }

    if (seat.availability === "held") {
        return "held";
    }

    if (!isSeatSelectable(seat)) {
        return "unavailable";
    }

    return selectedIds.has(seat._id.toLowerCase())
        ? "selected"
        : "available";
}

function formatShowDate(value) {
    if (!value || !Number.isFinite(Date.parse(value))) {
        return "—";
    }

    return new Date(value).toLocaleDateString("en-LK", {
        weekday: "short",
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "Asia/Colombo"
    });
}

function formatShowTime(value) {
    if (!value || !Number.isFinite(Date.parse(value))) {
        return "—";
    }

    return new Date(value).toLocaleTimeString("en-LK", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Colombo"
    });
}

function SeatSelection() {
    const { token, user } = useContext(AuthContext);
    const owner = token && user ? String(user.id ?? user._id ?? "signed-in") : null;
    const { showtimeId: routeId } = useParams();
    const [searchParams] = useSearchParams();
    const location = useLocation();

    const showtimeId =
        routeId ||
        searchParams.get("showtimeId") ||
        location.state?.showtimeId ||
        location.state?.showtime?._id;

    if (!isValidObjectId(showtimeId)) {
        return (
            <section className="customer-seats">
                <div className="cs-message">
                    <Armchair size={54} />

                    <h2>
                        {showtimeId
                            ? "Invalid showtime"
                            : "Select a showtime"}
                    </h2>

                    <p>
                        Choose a movie and showtime
                        before selecting your seats.
                    </p>

                    <Link
                        to="/showtimes"
                        className="cs-primary"
                    >
                        Browse Showtimes
                        <ArrowRight size={18} />
                    </Link>
                </div>
            </section>
        );
    }

    return (
        <SeatSelectionContent
            key={JSON.stringify([showtimeId, owner])}
            recoverHold={Boolean(owner)}
            showtimeId={showtimeId.toLowerCase()}
        />
    );
}

function SeatSelectionContent({ showtimeId, recoverHold }) {
    const navigate = useNavigate();

    const [checkoutError, setCheckoutError] = useState("");

    const checkoutEnabled =
        import.meta.env.VITE_SEAT_CHECKOUT_ENABLED === "true" &&
        import.meta.env.VITE_BOOKING_MOCK !== "true";
    const [availability, setAvailability] =
        useState(null);

    const [showtime, setShowtime] =
        useState(null);

    const [selectedIds, setSelectedIds] =
        useState([]);

    const [seatError, setSeatError] =
        useState("");

    const [showtimeError, setShowtimeError] =
        useState("");

    const [connection, setConnection] =
        useState("connecting");

    const [retry, setRetry] = useState(0);

    const [activeHold, setActiveHold] = useState(null);
    const [holdBusy, setHoldBusy] = useState(false);

    const subscriptionRef = useRef(null);

    const refreshAvailability = useCallback(() => {
        subscriptionRef.current?.refresh();
    }, []);

    const handleHoldChange = useCallback((nextHold) => {
        setActiveHold(nextHold);
        setCheckoutError("");

        if (nextHold) {
            setSelectedIds(nextHold.seatIds);
        } else {
            setSelectedIds([]);
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();

        async function loadShowtime() {
            try {
                const response = await api.get(
                    `/api/showtimes/${encodeURIComponent(showtimeId)}`,
                    {
                        signal: controller.signal
                    }
                );

                if (controller.signal.aborted) {
                    return;
                }

                const result = response.data;
                const record = result?.data;

                if (
                    result?.success !== true ||
                    !record ||
                    record._id?.toLowerCase() !== showtimeId
                ) {
                    throw new Error(
                        "Invalid showtime details."
                    );
                }

                if (
                    !Number.isFinite(record.ticketPrice) ||
                    record.ticketPrice < 0
                ) {
                    throw new Error(
                        "Invalid ticket price."
                    );
                }

                if (
                    !record.startTime ||
                    !Number.isFinite(Date.parse(record.startTime))
                ) {
                    throw new Error(
                        "Invalid showtime date."
                    );
                }

                if (
                    record.status !== "scheduled" ||
                    Date.parse(record.startTime) <= Date.now()
                ) {
                    throw new Error(
                        "This showtime is no longer available."
                    );
                }

                setShowtime(record);
                setShowtimeError("");

            } catch (error) {
                if (controller.signal.aborted) {
                    return;
                }

                setShowtime(null);

                setShowtimeError(
                    error.response?.data?.message ||
                    error.message ||
                    "Unable to load showtime details."
                );
            }
        }

        void loadShowtime();

        return () => {
            controller.abort();
        };
    }, [showtimeId, retry]);

    useEffect(() => {
        const subscription = subscribeToSeatAvailability({
            showtimeId,

            onAvailability(response) {
                if (
                    response?.success !== true ||
                    !Array.isArray(response.data) ||
                    response.showtimeId?.toLowerCase() !== showtimeId
                ) {
                    setSeatError(
                        "Invalid seat availability response."
                    );
                    return;
                }

                setAvailability(response);

                setSelectedIds((previous) =>
                    reconcileSeatSelection(
                        previous,
                        response.data
                    )
                );

                setSeatError("");
            },

            onError(error) {
                setSeatError(
                    error?.response?.data?.message ||
                    "Unable to refresh seat availability."
                );
            },

            onConnectionChange(status) {
                setConnection(status);
            }
        });

        subscriptionRef.current = subscription;

        return () => {
            subscriptionRef.current = null;
            subscription.unsubscribe();
        };
    }, [showtimeId, retry]);

    const seats = availability?.data || [];

    const rows = groupSeatsByRow(seats);

    const displayedIds =
        activeHold?.seatIds ?? selectedIds;

    const selectedSeats = getSelectedSeats(
        displayedIds,
        seats
    );

    const selectedSet = new Set(displayedIds);

    const availableCount = seats.filter(
        isSeatSelectable
    ).length;

    const movie = showtime?.movieId;
    const hall = showtime?.hallId;
    const cinema = hall?.cinemaId;

    const hallId =
        typeof hall === "string"
            ? hall
            : hall?._id;

    const hallMismatch = Boolean(
        availability &&
        showtime &&
        (
            !hallId ||
            hallId !== availability.hallId
        )
    );

    const error =
        showtimeError ||
        seatError ||
        (
            hallMismatch
                ? "Seat layout does not match this showtime."
                : ""
        );

    const ticketPrice = showtime?.ticketPrice;

    const hasPrice =
        Number.isFinite(ticketPrice) &&
        ticketPrice >= 0 &&
        Number.isFinite(
            ticketPrice * selectedSeats.length
        );

    const total = hasPrice
        ? calculateSeatTotal(
            ticketPrice,
            selectedSeats.length
        )
        : null;

    const ready = Boolean(
        availability &&
        showtime &&
        !error
    );

    function handleCheckout() {
        if (
            !checkoutEnabled ||
            !activeHold ||
            !ready ||
            !hasPrice ||
            holdBusy
        ) {
            return;
        }

        try {
            const checkoutState = buildSeatCheckoutState(
                showtimeId,
                activeHold
            );

            setCheckoutError("");

            navigate("/booking", {
                state: checkoutState
            });
        } catch (checkoutFailure) {
            setCheckoutError(
                checkoutFailure.message ||
                "Unable to continue to checkout."
            );

            refreshAvailability();
        }
    }

    function handleSeatClick(seat) {
        if (
            !ready ||
            holdBusy ||
            activeHold ||
            !isSeatSelectable(seat)
        ) {
            return;
        }

        setSelectedIds((previous) =>
            toggleSeatSelection(previous, seat)
        );
    }

    function handleRetry() {
        setSeatError("");
        setShowtimeError("");
        setAvailability(null);
        setShowtime(null);
        setSelectedIds([]);
        setRetry((previous) => previous + 1);
    }

    return (
        <section className="customer-seats">

            <Link to="/showtimes" className="cs-back">
                <ArrowLeft size={18} />
                Back to Showtimes
            </Link>

            <div className="cs-heading">

                <div>
                    <span className="cs-eyebrow">
                        SEAT SELECTION
                    </span>

                    <h1>Select Your Seats</h1>

                    <p>
                        Choose your preferred seats
                        from the cinema layout.
                    </p>
                </div>

                <div
                    className={
                        connection === "subscribed"
                            ? "cs-connection cs-online"
                            : "cs-connection"
                    }
                >
                    <span />

                    {connection === "subscribed"
                        ? "Live updates"
                        : connection === "connecting" ||
                          connection === "connected"
                            ? "Connecting..."
                            : "Live updates unavailable"}
                </div>

            </div>

            {error && (
                <div className="cs-error" role="alert">

                    <AlertCircle size={20} />

                    <span>{error}</span>

                    <button
                        type="button"
                        onClick={handleRetry}
                    >
                        <RefreshCw size={16} />
                        Retry
                    </button>

                </div>
            )}

            {showtime && (
                <div className="cs-showtime-info">

                    <div className="cs-info-item">
                        <Film size={22} />

                        <div>
                            <small>Movie</small>

                            <strong>
                                {movie?.title || "—"}
                            </strong>

                            <span>
                                {movie?.language || "—"}
                            </span>
                        </div>
                    </div>

                    <div className="cs-info-item">
                        <MapPin size={22} />

                        <div>
                            <small>Cinema & Hall</small>

                            <strong>
                                {cinema?.name || "—"}
                            </strong>

                            <span>
                                {hall?.name || "—"}
                                {" · "}
                                {hall?.screenType || "—"}
                            </span>
                        </div>
                    </div>

                    <div className="cs-info-item">
                        <CalendarDays size={22} />

                        <div>
                            <small>Date</small>

                            <strong>
                                {formatShowDate(
                                    showtime.startTime
                                )}
                            </strong>
                        </div>
                    </div>

                    <div className="cs-info-item">
                        <Clock size={22} />

                        <div>
                            <small>Showtime</small>

                            <strong>
                                {formatShowTime(
                                    showtime.startTime
                                )}
                            </strong>

                            <span>
                                Ends at{" "}
                                {formatShowTime(
                                    showtime.endTime
                                )}
                            </span>
                        </div>
                    </div>

                </div>
            )}

            <div className="cs-content">

                <div className="cs-map">

                    <div className="cs-map-heading">
                        <h2>Seat Layout</h2>

                        {availability && !hallMismatch && (
                            <span>
                                {availableCount} available
                            </span>
                        )}
                    </div>

                    <div className="cs-screen">
                        <span>SCREEN</span>
                    </div>

                    {!ready && !error && (
                        <div
                            className="cs-empty"
                            role="status"
                        >
                            <RefreshCw
                                size={32}
                                className="cs-spinner"
                            />

                            <p>Loading seat layout...</p>
                        </div>
                    )}

                    {ready && seats.length === 0 && (
                        <div className="cs-empty">

                            <Armchair size={48} />

                            <h3>No seats available</h3>

                            <p>
                                This hall has no seats
                                configured yet.
                            </p>
                        </div>
                    )}

                    {ready && seats.length > 0 && (
                        <div className="cs-grid-scroll">

                            <div
                                className="cs-grid"
                                role="group"
                                aria-label="Cinema seats"
                            >

                                {rows.map(({
                                    row,
                                    seats: rowSeats
                                }) => (
                                    <div
                                        key={row}
                                        className="cs-row"
                                        role="group"
                                        aria-label={`Row ${row}`}
                                    >
                                        <span className="cs-row-label">
                                            {row}
                                        </span>

                                        {rowSeats.map((seat) => {
                                            const state =
                                                getSeatState(
                                                    seat,
                                                    selectedSet
                                                );

                                            const label =
                                                getSeatLabel(seat);

                                            return (
                                                <button
                                                    key={seat._id}
                                                    type="button"
                                                    className={
                                                        `cs-seat cs-seat-${state}`
                                                    }
                                                    disabled={
                                                        !isSeatSelectable(seat) ||
                                                        Boolean(activeHold) ||
                                                        holdBusy
                                                    }
                                                    aria-pressed={
                                                        state === "selected"
                                                    }
                                                    aria-label={
                                                        `${label}, ${seat.seatType}, ${state}`
                                                    }
                                                    title={
                                                        `${label} - ${seat.seatType} - ${state}`
                                                    }
                                                    onClick={() =>
                                                        handleSeatClick(seat)
                                                    }
                                                >
                                                    <Armchair size={22} />

                                                    <span>
                                                        {label}
                                                    </span>
                                                </button>
                                            );
                                        })}

                                        <span
                                            className="cs-row-label"
                                            aria-hidden="true"
                                        >
                                            {row}
                                        </span>

                                    </div>
                                ))}

                            </div>

                        </div>
                    )}

                    <div className="cs-legend">

                        {LEGEND.map(([state, label]) => (
                            <div key={state}>
                                <span
                                    className={
                                        `cs-key cs-seat-${state}`
                                    }
                                />
                                {label}
                            </div>
                        ))}

                    </div>

                </div>

                <aside className="cs-summary">

                    <h2>
                        <Ticket size={22} />
                        Booking Summary
                    </h2>

                    <div className="cs-summary-section">

                        <span>Selected Seats</span>

                        <div
                            className="cs-selected-list"
                            aria-live="polite"
                        >
                            {selectedSeats.length === 0 ? (
                                <p>No seats selected</p>
                            ) : (
                                selectedSeats.map((seat) => (
                                    <button
                                        type="button"
                                        key={seat._id}
                                        onClick={() =>
                                            handleSeatClick(seat)
                                        }
                                        disabled={!ready || Boolean(activeHold) || holdBusy}
                                        aria-label={
                                            `Remove ${getSeatLabel(seat)}`
                                        }
                                    >
                                        {getSeatLabel(seat)} ×
                                    </button>
                                ))
                            )}
                        </div>

                    </div>

                    <div className="cs-summary-line">
                        <span>Tickets</span>

                        <strong>
                            {selectedSeats.length}
                        </strong>
                    </div>

                    <div className="cs-summary-line">
                        <span>Price per ticket</span>

                        <strong>
                            {hasPrice
                                ? formatSeatCurrency(ticketPrice)
                                : "—"}
                        </strong>
                    </div>

                    <div
                        className="cs-total"
                        aria-live="polite"
                    >
                        <span>Total Amount</span>

                        <strong>
                            {total !== null && !error
                                ? formatSeatCurrency(total)
                                : "—"}
                        </strong>
                    </div>

                    {selectedSeats.length > 0 && !activeHold && !holdBusy && (
                        <button
                            type="button"
                            className="cs-clear"
                            onClick={() => setSelectedIds([])}
                        >
                            Clear Selection
                        </button>
                    )}

                    <SeatHoldPanel
                        recoverHold={recoverHold}
                        showtimeId={showtimeId}
                        selectedIds={selectedIds}
                        disabled={!ready || !hasPrice}
                        onHoldChange={handleHoldChange}
                        onBusyChange={setHoldBusy}
                        onRefresh={refreshAvailability}
                    />

                    <button
                        type="button"
                        className="cs-primary"
                        onClick={handleCheckout}
                        disabled={
                            !checkoutEnabled ||
                            !activeHold ||
                            !ready ||
                            !hasPrice ||
                            holdBusy
                        }
                    >
                        Continue to Checkout
                        <ArrowRight size={18} />
                    </button>

                    {checkoutError && (
                        <p role="alert" className="cs-note">
                            {checkoutError}
                        </p>
                    )}

                    <p className="cs-note">
                        {!activeHold
                            ? "Hold your selected seats before continuing."
                            : checkoutEnabled
                                ? "Continue before your reservation expires."
                                : "Your seats are temporarily reserved. Checkout integration is pending."}
                    </p>

                </aside>

            </div>

        </section>
    );
}

export default SeatSelection;