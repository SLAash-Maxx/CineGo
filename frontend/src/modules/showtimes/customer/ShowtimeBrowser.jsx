import { useEffect, useMemo, useState } from "react";
import { CalendarDays, MapPin, Clock3, Ticket } from "lucide-react";
import { Link } from "react-router-dom";
import Input from "../../../components/ui/Input";
import { fetchShowtimes } from "../services/showtimeService";
import { formatShowtimeDate, formatShowtimeTime } from "../components/showtimeFormat";
import "./ShowtimeBrowser.css";

function ShowtimeBrowser() {
    const [items, setItems] = useState([]);
    const [date, setDate] = useState("");
    const [movieSearch, setMovieSearch] = useState("");
    const [cinemaId, setCinemaId] = useState("");
    const [hallId, setHallId] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        fetchShowtimes()
            .then((data) => { if (active) setItems(data); })
            .catch((err) => { if (active) setError(err.response?.data?.message || "Showtimes are temporarily unavailable."); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);

    const dates = useMemo(() => [...new Set(items.map((item) =>
        new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(item.startTime))
    ))].sort(), [items]);

    const cinemas = [...new Map(items
        .filter((item) => item.hallId?.cinemaId?._id)
        .map((item) => [item.hallId.cinemaId._id, item.hallId.cinemaId])).values()];
    const halls = items
        .filter((item) => !cinemaId || item.hallId?.cinemaId?._id === cinemaId)
        .reduce((all, item) => {
            const hall = item.hallId;
            if (hall?._id && !all.some((entry) => entry._id === hall._id)) all.push(hall);
            return all;
        }, []);

    const visible = items.filter((item) => {
        const title = item.movieId?.title || "";
        const itemDate = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit"
        }).format(new Date(item.startTime));
        return (!date || date === itemDate) &&
            (!cinemaId || item.hallId?.cinemaId?._id === cinemaId) &&
            (!hallId || item.hallId?._id === hallId) &&
            title.toLowerCase().includes(movieSearch.toLowerCase());
    });

    return (
        <section className="st-customer">
            <div className="st-customer-hero">
                <span>YOUR NEXT MOVIE NIGHT</span>
                <h1>Find your showtime.</h1>
                <p>Choose a screening and continue to seat selection.</p>
            </div>
            <div className="st-customer-filters">
                <Input label="Search movies" placeholder="Search by movie title…" value={movieSearch} onChange={(e) => setMovieSearch(e.target.value)} />
                <label className="st-customer-date"><CalendarDays size={17} /> <span>Date</span>
                    <select value={date} onChange={(e) => setDate(e.target.value)}>
                        <option value="">All upcoming dates</option>
                        {dates.map((day) => <option key={day} value={day}>{day}</option>)}
                    </select>
                </label>
                <label className="st-customer-date"><MapPin size={17} /> <span>Cinema</span>
                    <select value={cinemaId} onChange={(e) => { setCinemaId(e.target.value); setHallId(""); }}>
                        <option value="">All cinemas</option>
                        {cinemas.map((cinema) => <option key={cinema._id} value={cinema._id}>{cinema.name}</option>)}
                    </select>
                </label>
                <label className="st-customer-date"><span>Hall</span>
                    <select value={hallId} onChange={(e) => setHallId(e.target.value)}>
                        <option value="">All halls</option>
                        {halls.map((hall) => <option key={hall._id} value={hall._id}>{hall.name}</option>)}
                    </select>
                </label>
            </div>
            {error && <div className="st-customer-error" role="alert">{error}</div>}
            {loading ? <p className="st-customer-empty">Loading available showtimes…</p> :
                visible.length === 0 ? <div className="st-customer-empty">No upcoming showtimes match your search. Please try another date or movie.</div> :
                <div className="st-customer-grid">
                    {visible.map((item) => (
                        <article className="st-showtime-card" key={item._id}>
                            <div className="st-card-poster">
                                {item.movieId?.posterUrl ? <img src={item.movieId.posterUrl} alt={`${item.movieId.title} poster`} /> : <div className="st-poster-fallback">CINEGO</div>}
                                <span>{item.movieId?.language || "Cinema"}</span>
                            </div>
                            <div className="st-card-content">
                                <h2>{item.movieId?.title || "Movie"}</h2>
                                <div className="st-card-meta"><MapPin size={15} /> {item.hallId?.cinemaId?.name || "Cinema"} · {item.hallId?.name || "Hall"}</div>
                                <div className="st-card-meta"><CalendarDays size={15} /> {formatShowtimeDate(item.startTime)}</div>
                                <div className="st-card-meta"><Clock3 size={15} /> {formatShowtimeTime(item.startTime)} – {formatShowtimeTime(item.endTime)}</div>
                                <div className="st-card-bottom">
                                    <strong>LKR {Number(item.ticketPrice).toLocaleString("en-LK")}</strong>
                                    <Link className="st-book-link" to={`/seats?showtimeId=${item._id}`}><Ticket size={15} /> Select seats</Link>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            }
        </section>
    );
}

export default ShowtimeBrowser;
