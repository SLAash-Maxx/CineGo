import { Armchair } from "lucide-react";

import {
    groupSeatsByRow,
    getSeatVisualState
} from "../utils/seatLayout";

import "./SeatLayoutGrid.css";

function SeatLayoutGrid({
    seats = [],
    onSeatClick
}) {

    const rows = groupSeatsByRow(seats);

    const interactive =
        typeof onSeatClick === "function";

    const SeatElement =
        interactive ? "button" : "div";

    return (
        <div className="seat-grid-scroll">

            <div
                className="seat-layout-grid"
                aria-label="Physical seat layout"
                role="group"
            >
                {rows.map(({ row, seats: rowSeats }) => (

                    <div
                        key={row}
                        className="seat-layout-row"
                        role="group"
                        aria-label={`Row ${row}`}
                    >
                        <span className="seat-layout-row-label">
                            {row}
                        </span>

                        <div className="seat-layout-row-seats">

                            {rowSeats.map((seat) => {

                                const visualState =
                                    getSeatVisualState(seat);

                                const label =
                                    `${seat.row}${seat.seatNumber}`;

                                const interactiveProps =
                                    interactive
                                        ? {
                                            type: "button",
                                            onClick: () =>
                                                onSeatClick(seat)
                                        }
                                        : {};

                                return (
                                    <SeatElement
                                        key={seat._id}
                                        className={
                                            `seat-layout-chair seat-layout-chair--${visualState}`
                                        }
                                        title={`${label} - ${visualState}`}
                                        {...interactiveProps}
                                    >
                                        <Armchair
                                            size={25}
                                            aria-hidden="true"
                                        />

                                        <span>{label}</span>

                                        <span className="seat-layout-sr-only">
                                            {visualState}
                                        </span>
                                    </SeatElement>
                                );
                            })}

                        </div>
                    </div>

                ))}
            </div>

        </div>
    );
}

export default SeatLayoutGrid;