import Modal from "../../../components/ui/Modal";
import { Armchair, Pencil, Trash2 } from "lucide-react";

import SeatRecordForm from "./SeatRecordForm";

import "./SeatRecordDialog.css";

function SeatRecordDialog({
    mode,
    seat,
    seats = [],
    onModeChange,
    onClose
}) {

    const label = seat
        ? `${seat.row}${seat.seatNumber}`
        : "";

    const titles = {
        view: `Seat ${label}`,
        add: "Add Individual Seat",
        edit: `Edit Seat ${label}`,
        delete: `Delete Seat ${label}`
    };

    return (
        <Modal
            open={Boolean(mode)}
            title={titles[mode] || "Seat Details"}
            onClose={onClose}
        >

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
                                onModeChange("delete")
                            }
                        >
                            <Trash2 size={17} />
                            Delete
                        </button>

                        <button
                            type="button"
                            className="seat-admin-primary"
                            onClick={() =>
                                onModeChange("edit")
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
                    onCancel={onClose}
                />
            )}

            {mode === "edit" && seat && (
                <SeatRecordForm
                    key={`edit-${seat._id}`}
                    seat={seat}
                    seats={seats}
                    onCancel={() => onModeChange("view")}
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
                        or booking history must be protected.
                    </p>

                    <p className="seat-record-note">
                        Deletion is unavailable until administrator
                        authentication and CRUD integration are complete.
                    </p>

                    <div className="seat-record-actions">

                        <button
                            type="button"
                            className="seat-admin-outline"
                            onClick={() => onModeChange("view")}
                        >
                            Cancel
                        </button>

                        <button
                            type="button"
                            className="seat-admin-primary"
                            disabled
                        >
                            Delete Seat
                        </button>

                    </div>

                </div>
            )}

        </Modal>
    );
}

export default SeatRecordDialog;