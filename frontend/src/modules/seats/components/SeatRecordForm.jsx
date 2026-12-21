import { useState } from "react";

import {
    validateSeatDraft
} from "../utils/seatFormValidation";

function SeatRecordForm({
    seat,
    seats,
    onCancel
}) {

    const editing = Boolean(seat);

    const [draft, setDraft] = useState({
        _id: seat?._id,
        row: seat?.row || "",
        seatNumber: seat?.seatNumber ?? "",
        seatType: seat?.seatType || "standard",
        status: seat?.status || "active"
    });

    const [touched, setTouched] = useState({});

    const validation =
        validateSeatDraft(draft, seats);

    function updateField(field, value) {

        setDraft((previous) => ({
            ...previous,
            [field]: value
        }));

        setTouched((previous) => ({
            ...previous,
            [field]: true
        }));
    }

    return (
        <form
            className="seat-record-form"
            onSubmit={(event) => event.preventDefault()}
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
                    required
                />

                {touched.row && validation.errors.row && (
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
                    required
                />

                {(
                    touched.row ||
                    touched.seatNumber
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
            </label>

            <label>
                Status

                <select
                    value={draft.status}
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
            </label>

            {editing && (
                <p className="seat-record-note">
                    Row and seat number cannot be changed
                    for an existing seat.
                </p>
            )}

            <p className="seat-record-note">
                Saving is unavailable until administrator
                authentication and CRUD integration are complete.
            </p>

            <div className="seat-record-actions">

                <button
                    type="button"
                    className="seat-admin-outline"
                    onClick={onCancel}
                >
                    Cancel
                </button>

                <button
                    type="submit"
                    className="seat-admin-primary"
                    disabled
                >
                    {editing ? "Save Changes" : "Add Seat"}
                </button>

            </div>

        </form>
    );
}

export default SeatRecordForm;