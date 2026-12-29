import { useState } from "react";

import {
    validateSeatDraft
} from "../utils/seatFormValidation";

function SeatRecordForm({
    seat,
    seats = [],
    busy = false,
    onSave,
    onCancel,
    onChange
}) {

    const editing = Boolean(seat);

    const [draft, setDraft] = useState({
        _id: seat?._id,
        row: seat?.row ?? "",
        seatNumber: seat?.seatNumber ?? "",
        seatType: seat?.seatType ?? "standard",
        status: seat?.status ?? "active"
    });

    const [touched, setTouched] = useState({});
    const [submitted, setSubmitted] = useState(false);

    const validation = validateSeatDraft(draft, seats);

    function updateField(field, value) {

        setDraft((previous) => ({
            ...previous,
            [field]: value
        }));

        setTouched((previous) => ({
            ...previous,
            [field]: true
        }));

        onChange?.();
    }

    function handleSubmit(event) {

        event.preventDefault();

        if (busy || typeof onSave !== "function") {
            return;
        }

        setSubmitted(true);

        if (!validation.valid) {
            return;
        }

        const payload = {
            row: draft.row.trim().toUpperCase(),
            seatNumber: Number(draft.seatNumber),
            seatType: draft.seatType,
            status: draft.status
        };

        onSave(payload);
    }

    return (
        <form
            className="seat-record-form"
            onSubmit={handleSubmit}
            noValidate
        >

            <label>
                Row

                <input
                    value={draft.row}
                    onChange={(event) =>
                        updateField(
                            "row",
                            event.target.value.toUpperCase()
                        )
                    }
                    placeholder="A"
                    readOnly={editing}
                    disabled={busy}
                    required
                />

                {(touched.row || submitted) &&
                    validation.errors.row && (
                        <small role="alert">
                            {validation.errors.row}
                        </small>
                    )}
            </label>

            <label>
                Seat Number

                <input
                    type="number"
                    min="1"
                    step="1"
                    value={draft.seatNumber}
                    onChange={(event) =>
                        updateField(
                            "seatNumber",
                            event.target.value
                        )
                    }
                    placeholder="1"
                    readOnly={editing}
                    disabled={busy}
                    required
                />

                {(
                    touched.row ||
                    touched.seatNumber ||
                    submitted
                ) && validation.errors.seatNumber && (
                    <small role="alert">
                        {validation.errors.seatNumber}
                    </small>
                )}
            </label>

            <label>
                Seat Type

                <select
                    value={draft.seatType}
                    disabled={busy}
                    onChange={(event) =>
                        updateField(
                            "seatType",
                            event.target.value
                        )
                    }
                >
                    <option value="standard">
                        Standard
                    </option>

                    <option value="premium">
                        Premium
                    </option>
                </select>

                {validation.errors.seatType && (
                    <small role="alert">
                        {validation.errors.seatType}
                    </small>
                )}
            </label>

            <label>
                Status

                <select
                    value={draft.status}
                    disabled={busy}
                    onChange={(event) =>
                        updateField(
                            "status",
                            event.target.value
                        )
                    }
                >
                    <option value="active">
                        Active
                    </option>

                    <option value="unavailable">
                        Unavailable
                    </option>
                </select>

                {validation.errors.status && (
                    <small role="alert">
                        {validation.errors.status}
                    </small>
                )}
            </label>

            {editing && (
                <p className="seat-record-note">
                    Row and seat number cannot be changed
                    for an existing seat.
                </p>
            )}

            <div className="seat-record-actions">

                <button
                    type="button"
                    className="seat-admin-outline"
                    onClick={onCancel}
                    disabled={busy}
                >
                    Cancel
                </button>

                <button
                    type="submit"
                    className="seat-admin-primary"
                    disabled={
                        busy ||
                        typeof onSave !== "function"
                    }
                >
                    {busy
                        ? "Saving..."
                        : editing
                            ? "Save Changes"
                            : "Add Seat"}
                </button>

            </div>

        </form>
    );
}

export default SeatRecordForm;