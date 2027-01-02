import { useCallback, useEffect, useMemo, useState } from "react";
import {
    CalendarClock, Plus, RefreshCw, Pencil, Ban, Copy,
    CheckCircle2, Layers, Trash2
} from "lucide-react";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import DataTable from "../../../components/ui/DataTable";
import socket from "../../../services/socket";
import {
    bulkCreateShowtimes, cancelShowtime, completeShowtime, createShowtime,
    fetchHalls, fetchMovies, fetchShowtimes, fetchShowtimeStats,
    syncCompletedShowtimes, updateShowtime
} from "../services/showtimeService";
import {
    expandDateRange, formatShowtimeDate, formatShowtimeTime,
    shiftLocalDateTimeByDays, sriLankaInputToIso, toLocalDateTimeInput
} from "../components/showtimeFormat";
import "./ShowtimeManagement.css";

const emptyForm = {
    movieId: "", hallId: "", startTime: "", ticketPrice: "1200"
};

const emptyBulkForm = {
    movieId: "",
    hallId: "",
    startDate: "",
    endDate: "",
    ticketPrice: "1200",
    times: ["10:30", "14:30", "18:30"]
};

function ShowtimeManagement() {
    const [showtimes, setShowtimes] = useState([]);
    const [stats, setStats] = useState(null);
    const [movies, setMovies] = useState([]);
    const [halls, setHalls] = useState([]);
    const [form, setForm] = useState(emptyForm);
    const [bulkForm, setBulkForm] = useState(emptyBulkForm);
    const [newTimeSlot, setNewTimeSlot] = useState("21:00");
    const [editing, setEditing] = useState(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [bulkModalOpen, setBulkModalOpen] = useState(false);
    const [filters, setFilters] = useState({ date: "", movieId: "", hallId: "", status: "", sort: "startTime" });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [error, setError] = useState("");
    const [warning, setWarning] = useState("");
    const [notice, setNotice] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        setWarning("");
        try {
            const [scheduleRes, movieRes, hallRes, statsRes] = await Promise.allSettled([
                fetchShowtimes({ ...filters, admin: "true" }),
                fetchMovies(),
                fetchHalls(),
                fetchShowtimeStats()
            ]);

            if (scheduleRes.status === "fulfilled") {
                setShowtimes(scheduleRes.value);
            } else {
                setError(
                    scheduleRes.reason?.response?.data?.message ||
                    "Could not load showtime data. Check the API and your admin login."
                );
            }

            if (movieRes.status === "fulfilled") {
                setMovies(movieRes.value);
            } else {
                setWarning("Movie list is currently unavailable. Ensure the Movies API is running to create or edit screenings.");
            }

            if (hallRes.status === "fulfilled") {
                setHalls(hallRes.value);
            }

            if (statsRes.status === "fulfilled") {
                setStats(statsRes.value);
            }
        } finally {
            setLoading(false);
        }
    }, [filters]);

    useEffect(() => { load(); }, [load]);

    useEffect(() => {
        const handleConnect = () => {
            socket.emit("showtimes:subscribe");
        };
        const handleUpdate = () => { load(); };

        if (!socket.connected) socket.connect();
        else handleConnect();

        socket.on("connect", handleConnect);
        socket.on("showtime:updated", handleUpdate);

        return () => {
            socket.emit("showtimes:unsubscribe");
            socket.off("connect", handleConnect);
            socket.off("showtime:updated", handleUpdate);
        };
    }, [load]);

    const selectedMovie = movies.find((movie) => movie._id === form.movieId);
    const calculatedEnd = useMemo(() => {
        if (!form.startTime || !selectedMovie?.duration) return "";
        const start = new Date(`${form.startTime}:00+05:30`);
        if (Number.isNaN(start.getTime())) return "";
        return new Date(start.getTime() + Number(selectedMovie.duration) * 60000);
    }, [form.startTime, selectedMovie]);

    const bulkDates = useMemo(
        () => expandDateRange(bulkForm.startDate, bulkForm.endDate, 14),
        [bulkForm.startDate, bulkForm.endDate]
    );
    const bulkPreviewSlots = useMemo(() => {
        const slots = [];
        for (const dateKey of bulkDates) {
            for (const time of bulkForm.times) {
                if (time) slots.push(`${dateKey}T${time}`);
            }
        }
        return slots;
    }, [bulkDates, bulkForm.times]);

    const openCreate = () => {
        setEditing(null);
        setForm(emptyForm);
        setError("");
        setNotice("");
        setModalOpen(true);
    };

    const openDuplicate = (item) => {
        setEditing(null);
        const originalLocal = toLocalDateTimeInput(item.startTime);
        setForm({
            movieId: item.movieId?._id || item.movieId,
            hallId: item.hallId?._id || item.hallId,
            startTime: shiftLocalDateTimeByDays(originalLocal, 1),
            ticketPrice: String(item.ticketPrice)
        });
        setError("");
        setNotice("");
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
        setNotice("");
        setModalOpen(true);
    };

    const openBulk = () => {
        setBulkForm(emptyBulkForm);
        setError("");
        setNotice("");
        setBulkModalOpen(true);
    };

    const submit = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError("");
        try {
            const startTime = sriLankaInputToIso(form.startTime);
            const duration = Number(selectedMovie?.duration || editing?.movieId?.duration);
            if (!Number.isFinite(duration) || duration <= 0) {
                throw new Error("Choose a movie with a valid runtime.");
            }
            const endTime = new Date(new Date(startTime).getTime() + duration * 60000).toISOString();
            if (!Number.isFinite(new Date(endTime).getTime())) {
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

    const submitBulk = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError("");
        try {
            if (bulkPreviewSlots.length === 0) {
                throw new Error("Choose a valid date range and at least one time slot.");
            }
            if (bulkPreviewSlots.length > 50) {
                throw new Error("Bulk scheduling supports up to 50 showtimes at once.");
            }
            const startTimes = bulkPreviewSlots.map((slot) => sriLankaInputToIso(slot));
            const result = await bulkCreateShowtimes({
                movieId: bulkForm.movieId,
                hallId: bulkForm.hallId,
                startTimes,
                ticketPrice: Number(bulkForm.ticketPrice)
            });
            setBulkModalOpen(false);
            setNotice(result.message || `${startTimes.length} showtime(s) created.`);
            await load();
        } catch (err) {
            setError(err.response?.data?.message || err.message || "Unable to bulk schedule showtimes.");
        } finally {
            setSaving(false);
        }
    };

    const addBulkTimeSlot = () => {
        if (!newTimeSlot || bulkForm.times.includes(newTimeSlot)) return;
        setBulkForm({
            ...bulkForm,
            times: [...bulkForm.times, newTimeSlot].sort()
        });
    };

    const removeBulkTimeSlot = (slotToRemove) => {
        setBulkForm({
            ...bulkForm,
            times: bulkForm.times.filter((slot) => slot !== slotToRemove)
        });
    };

    const markCompleted = async (item) => {
        setError("");
        try {
            await completeShowtime(item._id);
            setNotice("Showtime marked as completed.");
            await load();
        } catch (err) {
            setError(err.response?.data?.message || "Unable to mark showtime as completed.");
        }
    };

    const handleSyncCompleted = async () => {
        setSyncing(true);
        setError("");
        try {
            const result = await syncCompletedShowtimes();
            setNotice(result.message || "Completed showtimes synced.");
            await load();
        } catch (err) {
            setError(err.response?.data?.message || "Unable to sync completed showtimes.");
        } finally {
            setSyncing(false);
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
        {
            key: "actions",
            label: "Actions",
            render: (row) => {
                const hasEnded = new Date(row.endTime) <= new Date();
                return (
                    <div className="st-actions">
                        {row.status === "scheduled" && (
                            <Button variant="outline" onClick={() => openEdit(row)} aria-label="Edit showtime" title="Edit showtime">
                                <Pencil size={15} />
                            </Button>
                        )}
                        <Button variant="outline" onClick={() => openDuplicate(row)} aria-label="Duplicate showtime for next day" title="Duplicate (+1 day)">
                            <Copy size={15} />
                        </Button>
                        {row.status === "scheduled" && hasEnded && (
                            <Button variant="outline" onClick={() => markCompleted(row)} aria-label="Mark showtime completed" title="Mark completed">
                                <CheckCircle2 size={15} />
                            </Button>
                        )}
                        {row.status === "scheduled" && (
                            <Button variant="danger" onClick={() => cancel(row)} aria-label="Cancel showtime" title="Cancel showtime">
                                <Ban size={15} />
                            </Button>
                        )}
                    </div>
                );
            }
        }
    ];

    return (
        <section className="st-admin">
            <div className="st-page-heading">
                <div>
                    <span className="st-eyebrow">CINEGO ADMINISTRATION</span>
                    <h1><CalendarClock size={28} /> Showtime Management</h1>
                    <p>Plan screenings, bulk schedule halls and manage ticket prices.</p>
                </div>
                <div className="st-heading-actions">
                    <Button variant="outline" onClick={handleSyncCompleted} disabled={syncing}>
                        <CheckCircle2 size={16} />
                        {syncing ? "Syncing…" : `Sync completed${stats?.pastPendingCompletion ? ` (${stats.pastPendingCompletion})` : ""}`}
                    </Button>
                    <Button variant="outline" onClick={openBulk}>
                        <Layers size={16} /> Bulk schedule
                    </Button>
                    <Button onClick={openCreate}>
                        <Plus size={17} /> Add showtime
                    </Button>
                </div>
            </div>

            {stats && (
                <div className="st-stats-grid">
                    <div className="st-stat-card">
                        <span>Scheduled</span>
                        <strong>{stats.scheduled}</strong>
                    </div>
                    <div className="st-stat-card">
                        <span>Today (SL)</span>
                        <strong>{stats.todayScheduled}</strong>
                    </div>
                    <div className="st-stat-card">
                        <span>Completed</span>
                        <strong>{stats.completed}</strong>
                    </div>
                    <div className="st-stat-card">
                        <span>Cancelled</span>
                        <strong>{stats.cancelled}</strong>
                    </div>
                    <div className="st-stat-card">
                        <span>Avg Ticket (LKR)</span>
                        <strong>{Number(stats.averageTicketPrice || 0).toLocaleString("en-LK")}</strong>
                    </div>
                </div>
            )}

            {notice && <div className="st-notice" role="status">{notice}</div>}
            {warning && <div className="st-warning" role="status">{warning}</div>}
            {error && !modalOpen && !bulkModalOpen && <div className="st-error" role="alert">{error}</div>}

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
                        <option value="">All statuses</option>
                        <option value="scheduled">Scheduled</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="completed">Completed</option>
                    </select>
                </label>
                <label className="st-select-label">Sort
                    <select value={filters.sort} onChange={(e) => setFilters({ ...filters, sort: e.target.value })}>
                        <option value="startTime">Earliest first</option>
                        <option value="-startTime">Latest first</option>
                        <option value="ticketPrice">Price: Low → High</option>
                        <option value="-ticketPrice">Price: High → Low</option>
                    </select>
                </label>
                <Button variant="outline" onClick={() => setFilters({ date: "", movieId: "", hallId: "", status: "", sort: "startTime" })}>Clear</Button>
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

            <Modal open={bulkModalOpen} title="Bulk schedule showtimes" onClose={() => setBulkModalOpen(false)}>
                <form className="st-form" onSubmit={submitBulk}>
                    {error && <div className="st-error" role="alert">{error}</div>}
                    <label className="st-select-label">Movie
                        <select required value={bulkForm.movieId} onChange={(e) => setBulkForm({ ...bulkForm, movieId: e.target.value })}>
                            <option value="">Select a movie</option>
                            {movies.filter((movie) => movie.status !== "inactive").map((movie) =>
                                <option key={movie._id} value={movie._id}>{movie.title} ({movie.duration} min)</option>)}
                        </select>
                    </label>
                    <label className="st-select-label">Hall
                        <select required value={bulkForm.hallId} onChange={(e) => setBulkForm({ ...bulkForm, hallId: e.target.value })}>
                            <option value="">Select a hall</option>
                            {halls.filter((hall) => hall.status === "active").map((hall) =>
                                <option key={hall._id} value={hall._id}>{hall.name} — {hall.cinemaId?.name || "Cinema"}</option>)}
                        </select>
                    </label>
                    <div className="st-date-row">
                        <Input label="Start date (Sri Lanka)" type="date" required value={bulkForm.startDate} onChange={(e) => setBulkForm({ ...bulkForm, startDate: e.target.value })} />
                        <Input label="End date (optional, max 14 days)" type="date" min={bulkForm.startDate || undefined} value={bulkForm.endDate} onChange={(e) => setBulkForm({ ...bulkForm, endDate: e.target.value })} />
                    </div>
                    <div className="st-slots-editor">
                        <span className="st-select-label">Daily time slots (Sri Lanka)</span>
                        <div className="st-slot-chips">
                            {bulkForm.times.map((slot) => (
                                <span key={slot} className="st-slot-chip">
                                    {slot}
                                    <button type="button" onClick={() => removeBulkTimeSlot(slot)} aria-label={`Remove ${slot}`}>
                                        <Trash2 size={12} />
                                    </button>
                                </span>
                            ))}
                        </div>
                        <div className="st-slot-add">
                            <input type="time" value={newTimeSlot} onChange={(e) => setNewTimeSlot(e.target.value)} />
                            <Button type="button" variant="outline" onClick={addBulkTimeSlot}>Add time</Button>
                        </div>
                    </div>
                    <Input label="Ticket price (LKR)" type="number" min="0.01" step="0.01" required value={bulkForm.ticketPrice} onChange={(e) => setBulkForm({ ...bulkForm, ticketPrice: e.target.value })} />
                    {bulkPreviewSlots.length > 0 && (
                        <p className="st-runtime">
                            Will schedule {bulkPreviewSlots.length} showtime(s) across {bulkDates.length} day(s).
                            {bulkPreviewSlots.length > 50 ? " (Exceeds 50 max per batch)" : ""}
                        </p>
                    )}
                    <div className="st-form-actions">
                        <Button type="button" variant="outline" onClick={() => setBulkModalOpen(false)}>Close</Button>
                        <Button type="submit" disabled={saving || bulkPreviewSlots.length === 0 || bulkPreviewSlots.length > 50}>
                            {saving ? "Scheduling…" : `Create ${bulkPreviewSlots.length || ""} showtimes`}
                        </Button>
                    </div>
                </form>
            </Modal>
        </section>
    );
}

export default ShowtimeManagement;
