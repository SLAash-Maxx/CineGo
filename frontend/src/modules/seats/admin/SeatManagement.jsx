import { Eye, Check, Plus, Armchair } from "lucide-react";
import "./SeatManagement.css";

function SeatManagement() {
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
                    <select disabled>
                        <option>Select cinema</option>
                    </select>
                </label>

                <label>
                    Hall
                    <select disabled>
                        <option>Select hall</option>
                    </select>
                </label>

                <div className="seat-admin-capacity">
                    <span>Enabled Capacity</span>
                    <strong>—</strong>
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
                        disabled
                    >
                        <Plus size={18} />
                        Add Individual Seat
                    </button>

                </aside>

                <div className="seat-admin-visual">

                    <div className="seat-admin-screen">
                        SCREEN
                    </div>

                    <div className="seat-admin-empty">
                        <Armchair size={48} />

                        <h3>No hall selected</h3>

                        <p>
                            Select a cinema and hall to view
                            the seat layout.
                        </p>
                    </div>

                </div>

            </div>

        </section>
    );
}

export default SeatManagement;