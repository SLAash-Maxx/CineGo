import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarClock, Plus, RefreshCw, Pencil, Ban } from "lucide-react";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import DataTable from "../../../components/ui/DataTable";
import {
    cancelShowtime, createShowtime, fetchHalls, fetchMovies,
    fetchShowtimes, updateShowtime
} from "../services/showtimeService";
import {
    formatShowtimeDate, formatShowtimeTime, sriLankaInputToIso,
    toLocalDateTimeInput
} from "../components/showtimeFormat";
import "./ShowtimeManagement.css";

const emptyForm = {
    movieId: "", hallId: "", startTime: "", ticketPrice: "1200"
};

function ShowtimeManagement() {
    const [showtimes, setShowtimes] = useState([]);
    const [movies, setMovies] = useState([]);
    const [halls, setHalls] = useState([]);
    const [form, setForm] = useState(emptyForm);
    const [editing, setEditing] = useState(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [filters, setFilters] = useState({ date: "", movieId: "", hallId: "", status: "" });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const [schedule, movieData, hallData] = await Promise.all([
                fetchShowtimes({ ...filters, admin: "true" }),
                fetchMovies(),
                fetchHalls()
            ]);
            setShowtimes(schedule);
            setMovies(movieData);
            setHalls(hallData);
        } catch (err) {
            setError(err.response?.data?.message || "Could not load showtime data. Check the API and your admin login.");
        } finally {
            setLoading(false);
        }
    }, [filters]);

    useEffect(() => { load(); }, [load]);

    const selectedMovie = movies.find((movie) => movie._id === form.movieId);
    const calculatedEnd = useMemo(() => {
        if (!form.startTime || !selectedMovie?.duration) return "";
        const start = new Date(`${form.startTime}:00+05:30`);
        return new Date(start.getTime() + Number(selectedMovie.duration) * 60000);
    }, [form.startTime, selectedMovie]);

    const openCreate = () => {
        setEditing(null);
        setForm(emptyForm);
        setError("");
        setModalOpen(true);
    };

    const openEdit = (item) => {
        setEditing(item);
        setForm({
            movieId: item.movieId?._id || item.movieId,
            hallId: item.hallId?._id || item.hallId,
            startTime: toLocalDateTimeInput(item.startTime),
            ticketPrice: String(item.ticketPrice)
        });
        setError("");
        setModalOpen(true);
    };

    const submit = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError("");
        try {
            const startTime = sriLankaInputToIso(form.startTime);
            const endTime = editing
                ? new Date(new Date(startTime).getTime() + Number(selectedMovie?.duration || editing.movieId?.duration) * 60000).toISOString()
                : calculatedEnd?.toISOString();
            if (!endTime || !Number.isFinite(new Date(endTime).getTime())) {
                throw new Error("Choose a movie with a valid runtime.");
            }
            const payload = {
                movieId: form.movieId,
                hallId: form.hallId,
                startTime,
                endTime,
                ticketPrice: Number(form.ticketPrice)
            };
            if (editing) await updateShowtime(editing._id, payload);
            else await createShowtime(payload);
            setModalOpen(false);
            setNotice(editing ? "Showtime updated." : "Showtime created.");
            await load();
        } catch (err) {
            setError(err.response?.data?.message || err.message || "Unable to save showtime.");
        } finally {
            setSaving(false);
        }
    };

    const cancel = async (item) => {
        if (!window.confirm("Cancel this showtime? It will remain in the schedule history.")) return;
        setError("");
        try {
            await cancelShowtime(item._id);
            setNotice("Showtime cancelled.");
            await load();
        } catch (err) {
            setError(err.response?.data?.message || "Unable to cancel showtime.");
        }
    };

    const columns = [
        { key: "movie", label: "Movie", render: (row) => row.movieId?.title || "Movie unavailable" },
        { key: "cinema", label: "Cinema", render: (row) => row.hallId?.cinemaId?.name || "—" },
        { key: "hall", label: "Hall", render: (row) => row.hallId?.name || "—" },
        { key: "date", label: "Date", render: (row) => formatShowtimeDate(row.startTime) },
        { key: "time", label: "Time", render: (row) => `${formatShowtimeTime(row.startTime)} – ${formatShowtimeTime(row.endTime)}` },
        { key: "price", label: "Price (LKR)", render: (row) => Number(row.ticketPrice).toLocaleString("en-LK") },
        { key: "status", label: "Status", render: (row) => <span className={`st-status st-${row.status}`}>{row.status}</span> },
        { key: "actions", label: "Actions", render: (row) => (
            <div className="st-actions">
                {row.status === "scheduled" && <Button variant="outline" onClick={() => openEdit(row)} aria-label="Edit showtime"><Pencil size={15} /></Button>}
                {row.status === "scheduled" && <Button variant="danger" onClick={() => cancel(row)} aria-label="Cancel showtime"><Ban size={15} /></Button>}
            </div>
        ) }
    ];

    return (
        <section className="st-admin">
            <div className="st-page-heading">
                <div>
                    <span className="st-eyebrow">CINEGO ADMINISTRATION</span>
                    <h1><CalendarClock size={28} /> Showtime Management</h1>
                    <p>Plan screenings, assign halls and manage ticket prices.</p>
                </div>
                <Button onClick={openCreate}><Plus size={17} /> Add showtime</Button>
            </div>

            {notice && <div className="st-notice" role="status">{notice}</div>}
            {error && !modalOpen && <div className="st-error" role="alert">{error}</div>}

            <div className="st-filter-panel">
                <Input label="Date" type="date" value={filters.date} onChange={(e) => setFilters({ ...filters, date: e.target.value })} />
                <label className="st-select-label">Movie
                    <select value={filters.movieId} onChange={(e) => setFilters({ ...filters, movieId: e.target.value })}>
                        <option value="">All movies</option>
                        {movies.map((movie) => <option key={movie._id} value={movie._id}>{movie.title}</option>)}
                    </select>
                </label>
                <label className="st-select-label">Hall
                    <select value={filters.hallId} onChange={(e) => setFilters({ ...filters, hallId: e.target.value })}>
                        <option value="">All halls</option>
                        {halls.map((hall) => <option key={hall._id} value={hall._id}>{hall.name} — {hall.cinemaId?.name || "Cinema"}</option>)}
                    </select>
                </label>
                <label className="st-select-label">Status
                    <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                        <option value="">All statuses</option><option value="scheduled">Scheduled</option><option value="cancelled">Cancelled</option><option value="completed">Completed</option>
                    </select>
                </label>
                <Button variant="outline" onClick={() => setFilters({ date: "", movieId: "", hallId: "", status: "" })}>Clear</Button>
            </div>

            <div className="st-table-card">
                <div className="st-table-heading">
                    <div><h2>Screening schedule</h2><span>{showtimes.length} showtime(s)</span></div>
                    <Button variant="outline" onClick={load} disabled={loading}><RefreshCw size={15} /> Refresh</Button>
                </div>
                {loading ? <p className="st-empty">Loading showtimes…</p> :
                    <DataTable columns={columns} rows={showtimes} />}
            </div>

            <Modal open={modalOpen} title={editing ? "Edit showtime" : "Create showtime"} onClose={() => setModalOpen(false)}>
                <form className="st-form" onSubmit={submit}>
                    {error && <div className="st-error" role="alert">{error}</div>}
                    <label className="st-select-label">Movie
                        <select required value={form.movieId} onChange={(e) => setForm({ ...form, movieId: e.target.value })}>
                            <option value="">Select a movie</option>
                            {movies.filter((movie) => movie.status !== "inactive").map((movie) =>
                                <option key={movie._id} value={movie._id}>{movie.title} ({movie.duration} min)</option>)}
                        </select>
                    </label>
                    <label className="st-select-label">Hall
                        <select required value={form.hallId} onChange={(e) => setForm({ ...form, hallId: e.target.value })}>
                            <option value="">Select a hall</option>
                            {halls.filter((hall) => hall.status === "active").map((hall) =>
                                <option key={hall._id} value={hall._id}>{hall.name} — {hall.cinemaId?.name || "Cinema"}</option>)}
                        </select>
                    </label>
                    <Input label="Start date & time (Sri Lanka)" type="datetime-local" required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
                    {calculatedEnd && <p className="st-runtime">Calculated end: {formatShowtimeDate(calculatedEnd)} at {formatShowtimeTime(calculatedEnd)} (movie runtime)</p>}
                    <Input label="Ticket price (LKR)" type="number" min="0.01" step="0.01" required value={form.ticketPrice} onChange={(e) => setForm({ ...form, ticketPrice: e.target.value })} />
                    <div className="st-form-actions">
                        <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Close</Button>
                        <Button type="submit" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Create showtime"}</Button>
                    </div>
                </form>
            </Modal>
        </section>
    );
}

export default ShowtimeManagement;
