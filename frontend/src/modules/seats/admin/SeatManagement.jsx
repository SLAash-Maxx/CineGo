import SeatRecordDialog from "../components/SeatRecordDialog";
import SeatLayoutGrid from "../components/SeatLayoutGrid";
import { useEffect, useState } from "react";
import { Eye, Check, Plus, Armchair } from "lucide-react";

import {
    getCinemas,
    getHallsByCinema
} from "../../cinemas/services/cinemaService";

import { fetchSeatsByHall } from "../services/seatApi";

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

    // Load cinema branchesHall change handlers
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

    // Load physical seats for the selected hall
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

    }, [hallId]);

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

    function handleCinemaChange(event) {

        setCinemaId(event.target.value);

        setHallId("");
        setHallResult(null);
        setSeatResult(null);
        setSelectedSeat(null);
        setDialogMode(null);
    }

    function handleHallChange(event) {

        setHallId(event.target.value);
        setSeatResult(null);
        setSelectedSeat(null);
        setDialogMode(null);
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
                        disabled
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

                    <strong>
                        {hallId &&
                            seatResult &&
                            !seatResult.error
                            ? enabledCapacity
                            : "—"}
                    </strong>
                </div>

            </div>

            <div className="seat-admin-editor">

                <aside className="seat-admin-config">

                    <h2>Layout Configuration</h2>

                    <label>
                        Number of Rows
                        <input
                            type="number"
                            min="1"
                            placeholder="Rows"
                            disabled
                        />
                    </label>

                    <label>
                        Seats per Row
                        <input
                            type="number"
                            min="1"
                            placeholder="Columns"
                            disabled
                        />
                    </label>

                    <label>
                        Starting Seat Number
                        <input
                            type="number"
                            min="1"
                            defaultValue="1"
                            disabled
                        />
                    </label>

                    <button
                        type="button"
                        className="seat-admin-primary"
                        disabled
                    >
                        Generate Layout
                    </button>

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
                        disabled={
                            !hallId ||
                            seatLoading ||
                            !seatResult ||
                            Boolean(seatResult.error)
                        }
                        onClick={() => {
                            setSelectedSeat(null);
                            setDialogMode("add");
                        }}
                    >
                        <Plus size={18} />
                        Add Individual Seat
                    </button>

                </aside>

                <div className="seat-admin-visual">

                    <div className="seat-admin-screen">
                        SCREEN
                    </div>

                    <div
                        className="seat-admin-empty"
                        aria-live="polite"
                    >
                        {(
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
                                    onSeatClick={(seat) => {
                                        setSelectedSeat(seat);
                                        setDialogMode("view");
                                    }}
                                />
                                <p>
                                    {enabledCapacity} active seats
                                    {" · "}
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
                seat={selectedSeat}
                seats={seats}
                onModeChange={setDialogMode}
                onClose={() => {
                    setDialogMode(null);
                    setSelectedSeat(null);
                }}
            />

        </section>
    );
}

export default SeatManagement;