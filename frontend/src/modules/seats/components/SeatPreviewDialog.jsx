import Modal from "../../../components/ui/Modal";
import SeatLayoutGrid from "./SeatLayoutGrid";

import "./SeatPreviewDialog.css";

function SeatPreviewDialog({
    open,
    onClose,
    cinemaName,
    hallName,
    seats = [],
    isDraft = false
}) {
    const activeSeats = seats.filter(
        (seat) => seat.status === "active"
    ).length;

    const unavailableSeats = seats.length - activeSeats;

    return (
        <Modal
            open={open}
            title="Seat Layout Preview"
            onClose={onClose}
        >
            <div className="seat-preview-content">

                <div className="seat-preview-heading">

                    <h3>{cinemaName}</h3>

                    <p>{hallName}</p>

                    {isDraft && (
                        <span className="seat-preview-draft">
                            Unsaved Draft Layout
                        </span>
                    )}

                </div>

                <div className="seat-preview-summary">

                    <div>
                        <span>Total Seats</span>
                        <strong>{seats.length}</strong>
                    </div>

                    <div>
                        <span>Active Seats</span>
                        <strong>{activeSeats}</strong>
                    </div>

                    <div>
                        <span>Unavailable Seats</span>
                        <strong>{unavailableSeats}</strong>
                    </div>

                </div>

                <div className="seat-preview-visual">

                    <div className="seat-admin-screen">
                        SCREEN
                    </div>

                    {seats.length === 0 ? (
                        <p>No seats configured.</p>
                    ) : (
                        <SeatLayoutGrid seats={seats} />
                    )}

                </div>

                <div className="seat-preview-legend">

                    <div>
                        <span className="seat-preview-standard" />
                        Standard
                    </div>

                    <div>
                        <span className="seat-preview-premium" />
                        Premium
                    </div>

                    <div>
                        <span className="seat-preview-unavailable" />
                        Unavailable
                    </div>

                </div>

                <div className="seat-preview-footer">

                    <button
                        type="button"
                        onClick={onClose}
                    >
                        Close Preview
                    </button>

                </div>

            </div>
        </Modal>
    );
}

export default SeatPreviewDialog;