import {
    Ticket,
    Film,
    MapPin,
    CalendarDays,
    Clock,
    Armchair,
    CheckCircle
} from "lucide-react";

import "./DigitalTicket.css";

function DigitalTicket({ confirmation }) {
    const showDate = new Date(
        confirmation.startTime
    ).toLocaleDateString("en-LK", {
        dateStyle: "full",
        timeZone: "Asia/Colombo"
    });

    const showTime = new Date(
        confirmation.startTime
    ).toLocaleTimeString("en-LK", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Colombo"
    });

    const formattedAmount = new Intl.NumberFormat("en-LK", {
        style: "currency",
        currency: confirmation.currency
    }).format(confirmation.totalAmount);

    return (
        <article className="bk-ticket">
            <header className="bk-ticket-header">
                <div className="bk-ticket-brand">
                    <Ticket size={28} />
                    <h2>CineGo</h2>
                </div>

                <span className="bk-ticket-badge">
                    DEMO TICKET
                </span>
            </header>

            <div className="bk-ticket-body">
                <div className="bk-ticket-movie">
                    <Film size={36} />

                    <div>
                        <h2>{confirmation.movie.title}</h2>
                        <p>
                            {confirmation.movie.language}
                            {" | "}
                            {confirmation.movie.duration} min
                        </p>
                    </div>
                </div>

                <div className="bk-ticket-details">
                    <div className="bk-ticket-detail">
                        <MapPin size={20} />
                        <div>
                            <small>Cinema & Hall</small>
                            <strong>
                                {confirmation.cinema.name}
                            </strong>
                            <p>
                                {confirmation.hall.name}
                                {" | "}
                                {confirmation.hall.screenType}
                            </p>
                        </div>
                    </div>

                    <div className="bk-ticket-detail">
                        <CalendarDays size={20} />
                        <div>
                            <small>Date</small>
                            <strong>{showDate}</strong>
                        </div>
                    </div>

                    <div className="bk-ticket-detail">
                        <Clock size={20} />
                        <div>
                            <small>Showtime</small>
                            <strong>{showTime}</strong>
                        </div>
                    </div>

                    <div className="bk-ticket-detail">
                        <Armchair size={20} />
                        <div>
                            <small>Selected Seats</small>

                            <div className="bk-ticket-seats">
                                {confirmation.selectedSeats.map(
                                    (seat) => (
                                        <span key={seat._id}>
                                            {seat.row}
                                            {seat.seatNumber}
                                        </span>
                                    )
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bk-ticket-payment">
                    <div>
                        <small>Total Paid (Simulated)</small>
                        <h2>{formattedAmount}</h2>
                    </div>

                    <span>
                        <CheckCircle size={18} />
                        Demo Paid
                    </span>
                </div>
            </div>

            <footer className="bk-ticket-footer">
                <small>Booking Reference</small>

                <strong>
                    {confirmation.bookingReference}
                </strong>

                <small>Transaction ID</small>

                <p>{confirmation.transactionId}</p>

                <div className="bk-ticket-disclaimer">
                    Demonstration only. Not valid for cinema
                    admission. No real payment was processed.
                </div>
            </footer>
        </article>
    );
}

export default DigitalTicket;