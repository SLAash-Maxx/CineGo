import { useEffect, useState } from "react";

import {
    Eye,
    Check,
    Plus,
    Armchair
} from "lucide-react";

import {
    getCinemas,
    getHallsByCinema
} from "../../cinemas/services/cinemaService";

import {
    fetchSeatsByHall
} from "../services/seatApi";

import {
    generateSeatLayout,
    MAX_LAYOUT_ROWS,
    MAX_SEATS_PER_ROW
} from "../utils/seatLayoutGenerator";

import SeatLayoutGrid from "../components/SeatLayoutGrid";
import SeatRecordDialog from "../components/SeatRecordDialog";
import SeatPreviewDialog from "../components/SeatPreviewDialog";

import "./SeatManagement.css";

function readRecords(response) {

    if (
        response?.success !== true ||
        !Array.isArray(response.data)
    ) {
        throw new Error("Invalid API response");
    }

    return response.data;
}

function getErrorMessage(error, fallback) {
    return error?.response?.data?.message || fallback;
}

function SeatManagement() {

    const [cinemaId, setCinemaId] = useState("");
    const [hallId, setHallId] = useState("");

    const [cinemaResult, setCinemaResult] = useState(null);
    const [hallResult, setHallResult] = useState(null);
    const [seatResult, setSeatResult] = useState(null);

    const [selectedSeat, setSelectedSeat] = useState(null);
    const [dialogMode, setDialogMode] = useState(null);

    const [rows, setRows] = useState("");
    const [seatsPerRow, setSeatsPerRow] = useState("");

    const [startingSeatNumber, setStartingSeatNumber] =
        useState("1");

    const [draftSeats, setDraftSeats] = useState(null);
    const [layoutError, setLayoutError] = useState("");
    const [previewOpen, setPreviewOpen] = useState(false);

    const [refreshVersion, setRefreshVersion] = useState(0);

    const [successMessage, setSuccessMessage] =
        useState("");

    // Load cinema branches
    useEffect(() => {

        let active = true;

        getCinemas()
            .then((response) => {

                if (active) {
                    setCinemaResult({
                        data: readRecords(response),
                        error: ""
                    });
                }
            })
            .catch((error) => {

                if (active) {
                    setCinemaResult({
                        data: [],
                        error: getErrorMessage(
                            error,
                            "Unable to load cinema branches."
                        )
                    });
                }
            });

        return () => {
            active = false;
        };

    }, []);

    // Load halls for the selected cinema
    useEffect(() => {

        if (!cinemaId) {
            return;
        }

        let active = true;

        getHallsByCinema(cinemaId)
            .then((response) => {

                if (active) {
                    setHallResult({
                        data: readRecords(response),
                        error: ""
                    });
                }
            })
            .catch((error) => {

                if (active) {
                    setHallResult({
                        data: [],
                        error: getErrorMessage(
                            error,
                            "Unable to load halls."
                        )
                    });
                }
            });

        return () => {
            active = false;
        };

    }, [cinemaId]);

    // Load physical seats and refresh after CRUD operations
    useEffect(() => {

        if (!hallId) {
            return;
        }

        let active = true;

        const controller = new AbortController();

        fetchSeatsByHall(hallId, {
            signal: controller.signal
        })
            .then((response) => {

                if (active) {
                    setSeatResult({
                        data: readRecords(response),
                        error: ""
                    });
                }
            })
            .catch((error) => {

                if (
                    active &&
                    !controller.signal.aborted
                ) {
                    setSeatResult({
                        data: [],
                        error: getErrorMessage(
                            error,
                            "Unable to load seat layout."
                        )
                    });
                }
            });

        return () => {
            active = false;
            controller.abort();
        };

    }, [hallId, refreshVersion]);

    const cinemas = cinemaResult?.data || [];
    const halls = hallResult?.data || [];
    const seats = seatResult?.data || [];

    const enabledCapacity = seats.filter(
        (seat) => seat.status === "active"
    ).length;

    const cinemaLoading = cinemaResult === null;

    const hallLoading =
        Boolean(cinemaId) && hallResult === null;

    const seatLoading =
        Boolean(hallId) && seatResult === null;

    const canGenerate =
        Boolean(hallId) &&
        Boolean(seatResult) &&
        !seatLoading &&
        !seatResult?.error;

    const hasDraft = draftSeats !== null;

    // Reset temporary layout
    function resetDraft() {

        setRows("");
        setSeatsPerRow("");
        setStartingSeatNumber("1");

        setDraftSeats(null);
        setLayoutError("");
        setPreviewOpen(false);
    }

    // Close seat record dialog
    function closeSeatDialog() {

        setDialogMode(null);
        setSelectedSeat(null);
    }

    // Reload saved seats from backend
    function refreshSeats() {

        if (!hallId) {
            return;
        }

        setSeatResult(null);

        setRefreshVersion(
            (previous) => previous + 1
        );
    }

    // Called only after a successful API operation
    function handleSeatSaved(message) {

        closeSeatDialog();

        setSuccessMessage(
            message || "Seat operation completed successfully."
        );

        refreshSeats();
    }

    function handleCinemaChange(event) {

        setCinemaId(event.target.value);

        setHallId("");
        setHallResult(null);
        setSeatResult(null);

        setSuccessMessage("");

        closeSeatDialog();
        resetDraft();
    }

    function handleHallChange(event) {

        setHallId(event.target.value);

        setSeatResult(null);
        setSuccessMessage("");

        closeSeatDialog();
        resetDraft();
    }

    // Open the individual seat creation form
    function handleAddSeat() {

        if (!canGenerate || hasDraft) {
            return;
        }

        setSuccessMessage("");
        setSelectedSeat(null);
        setDialogMode("add");
    }

    // Open a saved seat record
    function handleSeatClick(seat) {

        if (!canGenerate || hasDraft) {
            return;
        }

        setSuccessMessage("");
        setSelectedSeat(seat);
        setDialogMode("view");
    }

    // Generate a temporary layout
    function handleGenerateLayout() {

        if (!canGenerate) {
            return;
        }

        try {

            const generatedSeats = generateSeatLayout({
                hallId,
                rows,
                seatsPerRow,
                startingSeatNumber
            });

            setDraftSeats(generatedSeats);
            setLayoutError("");
            setSuccessMessage("");

            closeSeatDialog();

        } catch (error) {

            setLayoutError(error.message);
        }
    }

    function handleDiscardDraft() {
        resetDraft();
    }

    return (
        <section className="seat-admin-page">

            <div className="seat-admin-heading">

                <div>

                    <span className="seat-admin-eyebrow">
                        PHYSICAL SEAT CONFIGURATION
                    </span>

                    <h1>Seat Layout Editor</h1>

                    <p>
                        Layouts belong to halls. Booking availability
                        remains unique to each showtime.
                    </p>

                </div>

                <div className="seat-admin-actions">

                    <button
                        type="button"
                        className="seat-admin-outline"
                        disabled={
                            !canGenerate ||
                            (draftSeats ?? seats).length === 0
                        }
                        onClick={() => setPreviewOpen(true)}
                    >
                        <Eye size={18} />
                        Preview
                    </button>

                    <button
                        type="button"
                        className="seat-admin-primary"
                        disabled
                    >
                        <Check size={18} />
                        Save Layout
                    </button>

                </div>

            </div>

            <div className="seat-admin-selectors">

                <label>
                    Cinema Branch

                    <select
                        value={cinemaId}
                        onChange={handleCinemaChange}
                        disabled={
                            cinemaLoading ||
                            cinemas.length === 0
                        }
                    >

                        <option value="">
                            {cinemaLoading
                                ? "Loading cinemas..."
                                : cinemaResult?.error
                                    ? "Unable to load cinemas"
                                    : cinemas.length === 0
                                        ? "No cinemas available"
                                        : "Select cinema"}
                        </option>

                        {cinemas.map((cinema) => (
                            <option
                                key={cinema._id}
                                value={cinema._id}
                            >
                                {cinema.name}
                            </option>
                        ))}

                    </select>

                    {cinemaResult?.error && (
                        <small role="alert">
                            {cinemaResult.error}
                        </small>
                    )}

                </label>

                <label>
                    Hall

                    <select
                        value={hallId}
                        onChange={handleHallChange}
                        disabled={
                            !cinemaId ||
                            hallLoading ||
                            halls.length === 0
                        }
                    >

                        <option value="">
                            {!cinemaId
                                ? "Select cinema first"
                                : hallLoading
                                    ? "Loading halls..."
                                    : hallResult?.error
                                        ? "Unable to load halls"
                                        : halls.length === 0
                                            ? "No halls available"
                                            : "Select hall"}
                        </option>

                        {halls.map((hall) => (
                            <option
                                key={hall._id}
                                value={hall._id}
                            >
                                {hall.name}
                            </option>
                        ))}

                    </select>

                    {hallResult?.error && (
                        <small role="alert">
                            {hallResult.error}
                        </small>
                    )}

                </label>

                <div className="seat-admin-capacity">

                    <span>Enabled Capacity</span>

                    {hasDraft && (
                        <small>Saved layout only</small>
                    )}

                    <strong>
                        {canGenerate
                            ? enabledCapacity
                            : "\u2014"}
                    </strong>

                </div>

            </div>

            {successMessage && (
                <p
                    role="status"
                    className="seat-admin-success"
                >
                    {successMessage}
                </p>
            )}

            <div className="seat-admin-editor">

                <aside className="seat-admin-config">

                    <h2>Layout Configuration</h2>

                    <label>
                        Number of Rows

                        <input
                            type="number"
                            min="1"
                            max={MAX_LAYOUT_ROWS}
                            step="1"
                            placeholder="Rows"
                            value={rows}
                            disabled={!canGenerate}
                            onChange={(event) => {
                                setRows(event.target.value);
                                setLayoutError("");
                            }}
                        />

                    </label>

                    <label>
                        Seats per Row

                        <input
                            type="number"
                            min="1"
                            max={MAX_SEATS_PER_ROW}
                            step="1"
                            placeholder="Columns"
                            value={seatsPerRow}
                            disabled={!canGenerate}
                            onChange={(event) => {
                                setSeatsPerRow(
                                    event.target.value
                                );
                                setLayoutError("");
                            }}
                        />

                    </label>

                    <label>
                        Starting Seat Number

                        <input
                            type="number"
                            min="1"
                            step="1"
                            value={startingSeatNumber}
                            disabled={!canGenerate}
                            onChange={(event) => {
                                setStartingSeatNumber(
                                    event.target.value
                                );
                                setLayoutError("");
                            }}
                        />

                    </label>

                    <button
                        type="button"
                        className="seat-admin-primary"
                        disabled={!canGenerate}
                        onClick={handleGenerateLayout}
                    >
                        Generate Layout
                    </button>

                    {layoutError && (
                        <p
                            className="seat-admin-layout-error"
                            role="alert"
                        >
                            {layoutError}
                        </p>
                    )}

                    {hasDraft && (
                        <button
                            type="button"
                            className="seat-admin-outline"
                            onClick={handleDiscardDraft}
                        >
                            Discard Draft
                        </button>
                    )}

                    <div className="seat-admin-legend">

                        <h3>Seat Legend</h3>

                        <div>
                            <span className="seat-key-standard" />
                            Standard
                        </div>

                        <div>
                            <span className="seat-key-premium" />
                            Premium
                        </div>

                        <div>
                            <span className="seat-key-unavailable" />
                            Unavailable
                        </div>

                    </div>

                    <button
                        type="button"
                        className="seat-admin-outline seat-admin-add"
                        disabled={!canGenerate || hasDraft}
                        onClick={handleAddSeat}
                    >
                        <Plus size={18} />
                        Add Individual Seat
                    </button>

                </aside>

                <div className="seat-admin-visual">

                    {hasDraft && (
                        <div className="seat-admin-draft-banner">

                            <strong>Unsaved Draft Layout</strong>

                            <span>
                                {draftSeats.length} generated seats.
                                Database records are unchanged.
                            </span>

                        </div>
                    )}

                    <div className="seat-admin-screen">
                        SCREEN
                    </div>

                    <div
                        className="seat-admin-empty"
                        aria-live="polite"
                    >

                        {!hasDraft && (
                            !hallId ||
                            seatLoading ||
                            Boolean(seatResult?.error) ||
                            seats.length === 0
                        ) && <Armchair size={48} />}

                        {!hallId ? (

                            <>
                                <h3>No hall selected</h3>

                                <p>
                                    Select a cinema and hall to view
                                    the seat layout.
                                </p>
                            </>

                        ) : seatLoading ? (

                            <h3>Loading seat layout...</h3>

                        ) : seatResult?.error ? (

                            <>
                                <h3>Seat layout unavailable</h3>

                                <p role="alert">
                                    {seatResult.error}
                                </p>

                                <button
                                    type="button"
                                    className="seat-admin-outline"
                                    onClick={refreshSeats}
                                >
                                    Reload Seats
                                </button>
                            </>

                        ) : hasDraft ? (

                            <>
                                <SeatLayoutGrid
                                    seats={draftSeats}
                                />

                                <p>
                                    {draftSeats.length} draft seats
                                    {" \u00b7 "}
                                    Not saved
                                </p>
                            </>

                        ) : seats.length === 0 ? (

                            <>
                                <h3>No seats configured</h3>

                                <p>
                                    This hall does not have any
                                    physical seats yet.
                                </p>
                            </>

                        ) : (

                            <>
                                <SeatLayoutGrid
                                    seats={seats}
                                    onSeatClick={handleSeatClick}
                                />

                                <p>
                                    {enabledCapacity} active seats
                                    {" \u00b7 "}
                                    {seats.length - enabledCapacity}
                                    {" unavailable seats"}
                                </p>
                            </>

                        )}

                    </div>

                </div>

            </div>

            <SeatRecordDialog
                mode={dialogMode}
                hallId={hallId}
                seat={selectedSeat}
                seats={seats}
                onModeChange={setDialogMode}
                onClose={closeSeatDialog}
                onSaved={handleSeatSaved}
            />

            <SeatPreviewDialog
                open={previewOpen}
                onClose={() => setPreviewOpen(false)}
                cinemaName={
                    cinemas.find(
                        (cinema) => cinema._id === cinemaId
                    )?.name || ""
                }
                hallName={
                    halls.find(
                        (hall) => hall._id === hallId
                    )?.name || ""
                }
                seats={draftSeats ?? seats}
                isDraft={hasDraft}
            />

        </section>
    );
}

export default SeatManagement;