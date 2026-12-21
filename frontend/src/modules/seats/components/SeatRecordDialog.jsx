import { useRef, useState } from "react";

import Modal from "../../../components/ui/Modal";

import {
    Armchair,
    Pencil,
    Trash2
} from "lucide-react";

import SeatRecordForm from "./SeatRecordForm";

import {
    createSeat,
    updateSeat,
    deleteSeat
} from "../services/seatApi";

import "./SeatRecordDialog.css";

function getRequestError(error) {

    const response = error?.response;

    if (!response) {
        return "Could not confirm the change. Refresh the hall before retrying.";
    }

    if (response.status === 401) {
        return "Please sign in as an administrator.";
    }

    if (response.status === 403) {
        return "Administrator access is required.";
    }

    const message = response.data?.message;

    if (typeof message === "string" && message.trim()) {
        return message;
    }

    return `Seat request failed (HTTP ${response.status}).`;
}

function SeatRecordDialog({
    mode,
    hallId,
    seat,
    seats = [],
    onModeChange,
    onClose,
    onSaved
}) {

    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const pending = useRef(false);

    const label = seat
        ? `${seat.row}${seat.seatNumber}`
        : "";

    const titles = {
        view: `Seat ${label}`,
        add: "Add Individual Seat",
        edit: `Edit Seat ${label}`,
        delete: `Delete Seat ${label}`
    };

    function changeMode(nextMode) {

        if (pending.current) {
            return;
        }

        setError("");

        if (nextMode) {
            onModeChange(nextMode);
        } else {
            onClose();
        }
    }

    async function handleSubmit(values) {

        if (pending.current) {
            return;
        }

        if (!hallId || typeof onSaved !== "function") {
            setError("Seat management is not ready.");
            return;
        }

        if (!["add", "edit", "delete"].includes(mode)) {
            return;
        }

        if (mode !== "add") {

            const validSeat =
                /^[a-f0-9]{24}$/i.test(seat?._id ?? "") &&
                seat?.hallId === hallId &&
                seats.some(
                    (item) => item._id === seat._id
                );

            if (!validSeat) {
                setError("Please select a saved seat in this hall.");
                return;
            }
        }

        pending.current = true;
        setBusy(true);
        setError("");

        let result;

        try {

            if (mode === "add") {

                result = await createSeat({
                    hallId,
                    row: values.row,
                    seatNumber: values.seatNumber,
                    seatType: values.seatType,
                    status: values.status
                });

            } else if (mode === "edit") {

                result = await updateSeat(
                    seat._id,
                    {
                        seatType: values.seatType,
                        status: values.status
                    }
                );

            } else if (mode === "delete") {

                result = await deleteSeat(seat._id);
            }

        } catch (requestError) {

            setError(getRequestError(requestError));
            return;

        } finally {

            pending.current = false;
            setBusy(false);
        }

        if (result?.success !== true) {
            setError(
                typeof result?.message === "string"
                    ? result.message
                    : "Unable to confirm the seat operation."
            );
            return;
        }

        onSaved(
            typeof result.message === "string"
                ? result.message
                : "Seat operation completed successfully."
        );
    }

    return (
        <Modal
            open={Boolean(mode)}
            title={titles[mode] || "Seat Details"}
            onClose={() => changeMode(null)}
        >

            {error && (
                <p
                    className="seat-admin-layout-error"
                    role="alert"
                >
                    {error}
                </p>
            )}

            {mode === "view" && seat && (
                <div className="seat-record-dialog">

                    <div className="seat-record-icon">

                        <Armchair
                            size={42}
                            aria-hidden="true"
                        />

                        <strong>{label}</strong>

                    </div>

                    <dl className="seat-record-details">

                        <div>
                            <dt>Row</dt>
                            <dd>{seat.row}</dd>
                        </div>

                        <div>
                            <dt>Seat Number</dt>
                            <dd>{seat.seatNumber}</dd>
                        </div>

                        <div>
                            <dt>Seat Type</dt>
                            <dd>{seat.seatType}</dd>
                        </div>

                        <div>
                            <dt>Status</dt>

                            <dd className={
                                seat.status === "active"
                                    ? "seat-record-active"
                                    : "seat-record-unavailable"
                            }>
                                {seat.status}
                            </dd>
                        </div>

                    </dl>

                    <div className="seat-record-actions">

                        <button
                            type="button"
                            className="seat-admin-outline seat-record-delete"
                            onClick={() =>
                                changeMode("delete")
                            }
                        >
                            <Trash2 size={17} />
                            Delete
                        </button>

                        <button
                            type="button"
                            className="seat-admin-primary"
                            onClick={() =>
                                changeMode("edit")
                            }
                        >
                            <Pencil size={17} />
                            Edit Seat
                        </button>

                    </div>

                </div>
            )}

            {mode === "add" && (
                <SeatRecordForm
                    key="add"
                    seats={seats}
                    busy={busy}
                    onSave={handleSubmit}
                    onChange={() => setError("")}
                    onCancel={() => changeMode(null)}
                />
            )}

            {mode === "edit" && seat && (
                <SeatRecordForm
                    key={`edit-${seat._id}`}
                    seat={seat}
                    seats={seats}
                    busy={busy}
                    onSave={handleSubmit}
                    onChange={() => setError("")}
                    onCancel={() => changeMode("view")}
                />
            )}

            {mode === "delete" && seat && (
                <div className="seat-record-confirmation">

                    <p>
                        Are you sure you want to remove
                        seat <strong>{label}</strong>?
                    </p>

                    <p className="seat-record-note">
                        Seats associated with reservations
                        or booking history cannot be deleted.
                    </p>

                    <div className="seat-record-actions">

                        <button
                            type="button"
                            className="seat-admin-outline"
                            disabled={busy}
                            onClick={() => changeMode("view")}
                        >
                            Cancel
                        </button>

                        <button
                            type="button"
                            className="seat-admin-primary"
                            disabled={busy}
                            onClick={() => handleSubmit()}
                        >
                            {busy
                                ? "Deleting..."
                                : "Delete Seat"}
                        </button>

                    </div>

                </div>
            )}

        </Modal>
    );
}

export default SeatRecordDialog;