import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, MapPin, Clock3, Ticket, Film, RotateCcw, Radio } from "lucide-react";
import { Link } from "react-router-dom";
import Input from "../../../components/ui/Input";
import socket from "../../../services/socket";
import { fetchShowtimes } from "../services/showtimeService";
import {
    formatFriendlyDateLabel, formatShowtimeDate, formatShowtimeTime, getSriLankaDateKey
} from "../components/showtimeFormat";
import "./ShowtimeBrowser.css";

function ShowtimeBrowser() {
    const [items, setItems] = useState([]);
    const [date, setDate] = useState("");
    const [movieSearch, setMovieSearch] = useState("");
    const [cinemaId, setCinemaId] = useState("");
    const [hallId, setHallId] = useState("");
    const [language, setLanguage] = useState("");
    const [screenType, setScreenType] = useState("");
    const [sortBy, setSortBy] = useState("startTime");
    const [liveConnected, setLiveConnected] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadShowtimes = useCallback(async ({ silent = false, signal } = {}) => {
        if (!silent) setLoading(true);
        try {
            const data = await fetchShowtimes({}, { signal });
            if (signal?.aborted) return;
            setItems(data);
            setError("");
        } catch (err) {
            if (signal?.aborted || err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
            setError(err.response?.data?.message || "Showtimes are temporarily unavailable.");
        } finally {
            if (!silent && !signal?.aborted) setLoading(false);
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        loadShowtimes({ signal: controller.signal });
        return () => controller.abort();
    }, [loadShowtimes]);

    useEffect(() => {
        const handleConnect = () => {
            setLiveConnected(true);
            socket.emit("showtimes:subscribe");
        };
        const handleDisconnect = () => setLiveConnected(false);
        const handleUpdate = () => loadShowtimes({ silent: true });

        if (!socket.connected) socket.connect();
        else handleConnect();

        socket.on("connect", handleConnect);
        socket.on("disconnect", handleDisconnect);
        socket.on("showtime:updated", handleUpdate);

        return () => {
            socket.emit("showtimes:unsubscribe");
            socket.off("connect", handleConnect);
            socket.off("disconnect", handleDisconnect);
            socket.off("showtime:updated", handleUpdate);
        };
    }, [loadShowtimes]);

    const dateCounts = useMemo(() => {
        const counts = new Map();
        for (const item of items) {
            const key = getSriLankaDateKey(item.startTime);
            if (key) counts.set(key, (counts.get(key) || 0) + 1);
        }
        return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b));
    }, [items]);

    const cinemas = useMemo(() => [...new Map(items
        .filter((item) => item.hallId?.cinemaId?._id)
        .map((item) => [item.hallId.cinemaId._id, item.hallId.cinemaId])).values()], [items]);

    const halls = useMemo(() => items
        .filter((item) => !cinemaId || item.hallId?.cinemaId?._id === cinemaId)
        .reduce((all, item) => {
            const hall = item.hallId;
            if (hall?._id && !all.some((entry) => entry._id === hall._id)) all.push(hall);
            return all;
        }, []), [items, cinemaId]);

    const languages = useMemo(() => [...new Set(
        items.map((item) => item.movieId?.language).filter(Boolean)
    )].sort(), [items]);

    const screenTypes = useMemo(() => [...new Set(
        items.map((item) => item.hallId?.screenType).filter(Boolean)
    )].sort(), [items]);

    useEffect(() => {
        if (date && dateCounts.length > 0 && !dateCounts.some(([dayKey]) => dayKey === date)) {
            setDate("");
        }
    }, [date, dateCounts]);

    useEffect(() => {
        if (hallId && !halls.some((hall) => hall._id === hallId)) {
            setHallId("");
        }
    }, [hallId, halls]);

    const hasActiveFilters = Boolean(date || movieSearch || cinemaId || hallId || language || screenType || sortBy !== "startTime");

    const clearFilters = () => {
        setDate("");
        setMovieSearch("");
        setCinemaId("");
        setHallId("");
        setLanguage("");
        setScreenType("");
        setSortBy("startTime");
    };

    const visible = useMemo(() => {
        const filtered = items.filter((item) => {
            const title = item.movieId?.title || "";
            const itemDate = getSriLankaDateKey(item.startTime);
            return (!date || date === itemDate) &&
                (!cinemaId || item.hallId?.cinemaId?._id === cinemaId) &&
                (!hallId || item.hallId?._id === hallId) &&
                (!language || item.movieId?.language === language) &&
                (!screenType || item.hallId?.screenType === screenType) &&
                title.toLowerCase().includes(movieSearch.toLowerCase());
        });

        return filtered.sort((a, b) => {
            if (sortBy === "ticketPrice") return Number(a.ticketPrice) - Number(b.ticketPrice);
            if (sortBy === "-ticketPrice") return Number(b.ticketPrice) - Number(a.ticketPrice);
            if (sortBy === "-startTime") return new Date(b.startTime) - new Date(a.startTime);
            return new Date(a.startTime) - new Date(b.startTime);
        });
    }, [items, date, cinemaId, hallId, language, screenType, movieSearch, sortBy]);

    return (
        <section className="st-customer">
            <div className="st-customer-hero">
                <div className="st-hero-top">
                    <span>YOUR NEXT MOVIE NIGHT</span>
                    {liveConnected && (
                        <span className="st-live-badge"><Radio size={13} /> Live schedule</span>
                    )}
                </div>
                <h1>Find your showtime.</h1>
                <p>Choose a screening and continue to seat selection.</p>
            </div>

            {dateCounts.length > 0 && (
                <div className="st-date-strip" role="tablist" aria-label="Filter by date">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={date === ""}
                        className={`st-date-pill ${date === "" ? "is-active" : ""}`}
                        onClick={() => setDate("")}
                    >
                        <span>All Dates</span>
                        <small>{items.length}</small>
                    </button>
                    {dateCounts.map(([dayKey, count]) => (
                        <button
                            key={dayKey}
                            type="button"
                            role="tab"
                            aria-selected={date === dayKey}
                            className={`st-date-pill ${date === dayKey ? "is-active" : ""}`}
                            onClick={() => setDate(dayKey)}
                        >
                            <span>{formatFriendlyDateLabel(dayKey)}</span>
                            <small>{count}</small>
                        </button>
                    ))}
                </div>
            )}

            <div className="st-customer-filters">
                <Input label="Search movies" placeholder="Search by movie title…" value={movieSearch} onChange={(e) => setMovieSearch(e.target.value)} />
                <label className="st-customer-date"><MapPin size={16} /> <span>Cinema</span>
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
                <label className="st-customer-date"><span>Language</span>
                    <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                        <option value="">All languages</option>
                        {languages.map((lang) => <option key={lang} value={lang}>{lang}</option>)}
                    </select>
                </label>
                {screenTypes.length > 0 && (
                    <label className="st-customer-date"><span>Format</span>
                        <select value={screenType} onChange={(e) => setScreenType(e.target.value)}>
                            <option value="">All formats</option>
                            {screenTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                        </select>
                    </label>
                )}
                <label className="st-customer-date"><span>Sort</span>
                    <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                        <option value="startTime">Earliest first</option>
                        <option value="ticketPrice">Price: Low → High</option>
                        <option value="-ticketPrice">Price: High → Low</option>
                    </select>
                </label>
                {hasActiveFilters && (
                    <button type="button" className="st-clear-btn" onClick={clearFilters}>
                        <RotateCcw size={14} /> Reset
                    </button>
                )}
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
                                <div className="st-card-header">
                                    <h2>{item.movieId?.title || "Movie"}</h2>
                                    {item.hallId?.screenType && (
                                        <span className="st-format-badge">{item.hallId.screenType}</span>
                                    )}
                                </div>
                                <div className="st-card-meta"><MapPin size={15} /> {item.hallId?.cinemaId?.name || "Cinema"} · {item.hallId?.name || "Hall"}</div>
                                <div className="st-card-meta"><CalendarDays size={15} /> {formatShowtimeDate(item.startTime)}</div>
                                <div className="st-card-meta">
                                    <Clock3 size={15} /> {formatShowtimeTime(item.startTime)} – {formatShowtimeTime(item.endTime)}
                                    {item.movieId?.duration ? <span className="st-duration-tag"><Film size={12} /> {item.movieId.duration} min</span> : null}
                                </div>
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
