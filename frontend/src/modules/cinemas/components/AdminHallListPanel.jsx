import { useEffect, useMemo, useState } from "react";
import { Monitor, RefreshCw, X } from "lucide-react";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import Input from "../../../components/ui/Input";
import { extractApiError, getHallsByCinema } from "../services/cinemaService";
import "./AdminHallListPanel.css";

function AdminHallListPanel({
    cinemas = [],
    selectedCinemaId = "",
    onSelectCinema
}) {
    const [halls, setHalls] = useState([]);
    const [loadedKey, setLoadedKey] = useState("");
    const [error, setError] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [screenSearch, setScreenSearch] = useState("");
    const [reloadTick, setReloadTick] = useState(0);

    const effectiveCinemaId = useMemo(() => {
        if (selectedCinemaId && cinemas.some((c) => c._id === selectedCinemaId)) {
            return selectedCinemaId;
        }
        return cinemas[0]?._id || "";
    }, [cinemas, selectedCinemaId]);

    const selectedCinema = useMemo(
        () => cinemas.find((c) => c._id === effectiveCinemaId) || null,
        [cinemas, effectiveCinemaId]
    );

    const requestKey = effectiveCinemaId
        ? `${effectiveCinemaId}:${statusFilter}:${reloadTick}`
        : "";

    useEffect(() => {
        if (!effectiveCinemaId) {
            return;
        }

        let cancelled = false;
        const currentKey = `${effectiveCinemaId}:${statusFilter}:${reloadTick}`;

        const loadHalls = async () => {
            try {
                const response = await getHallsByCinema(effectiveCinemaId, {
                    status: statusFilter
                });
                if (!cancelled) {
                    setHalls(Array.isArray(response?.data) ? response.data : []);
                    setError("");
                    setLoadedKey(currentKey);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        extractApiError(err, "Failed to load halls for this cinema branch.")
                    );
                    setHalls([]);
                    setLoadedKey(currentKey);
                }
            }
        };

        loadHalls();

        return () => {
            cancelled = true;
        };
    }, [effectiveCinemaId, statusFilter, reloadTick]);

    const loading = Boolean(requestKey) && loadedKey !== requestKey;

    const visibleHalls = useMemo(() => {
        if (!effectiveCinemaId) return [];
        const term = screenSearch.trim().toLowerCase();
        if (!term) return halls;
        return halls.filter(
            (hall) =>
                hall.name?.toLowerCase().includes(term) ||
                hall.screenType?.toLowerCase().includes(term)
        );
    }, [effectiveCinemaId, halls, screenSearch]);

    const stats = useMemo(() => {
        const total = visibleHalls.length;
        const active = visibleHalls.filter((h) => h.status === "active").length;
        return { total, active, inactive: total - active };
    }, [visibleHalls]);

    const columns = useMemo(
        () => [
            {
                key: "name",
                label: "Hall Name",
                render: (row) => (
                    <div className="cg-hall-name-cell">
                        <Monitor size={16} aria-hidden="true" />
                        <span>{row.name}</span>
                    </div>
                )
            },
            {
                key: "screenType",
                label: "Screen Type",
                render: (row) => (
                    <span className="cg-screen-type-badge">{row.screenType}</span>
                )
            },
            {
                key: "capacity",
                label: "Seat Capacity",
                render: (row) =>
                    typeof row.capacity === "number" ? (
                        <strong>{row.capacity} seats</strong>
                    ) : (
                        <span className="cg-capacity-derived">Derived from Seats</span>
                    )
            },
            {
                key: "status",
                label: "Status",
                render: (row) => (
                    <span className={`cg-status-badge cg-status-${row.status}`}>
                        {row.status === "active" ? "Active" : "Inactive"}
                    </span>
                )
            }
        ],
        []
    );

    const handleCinemaChange = (event) => {
        const nextId = event.target.value;
        setError("");
        if (onSelectCinema) {
            onSelectCinema(nextId);
        }
    };

    const handleStatusChange = (event) => {
        setError("");
        setStatusFilter(event.target.value);
    };

    const handleRefresh = () => {
        setError("");
        setReloadTick((prev) => prev + 1);
    };

    return (
        <section
            id="admin-halls-section"
            className="cg-admin-halls-panel"
            aria-labelledby="admin-halls-heading"
        >
            <header className="cg-halls-panel-header">
                <div>
                    <h2 id="admin-halls-heading">Halls by Cinema Branch</h2>
                    <p className="cg-halls-panel-subtitle">
                        {selectedCinema
                            ? `Viewing halls for ${selectedCinema.name} (${selectedCinema.location}).`
                            : "Select a cinema branch to view its auditoriums and screen types."}
                    </p>
                </div>

                <div className="cg-halls-panel-actions">
                    <Button
                        variant="secondary"
                        onClick={handleRefresh}
                        disabled={loading || !effectiveCinemaId}
                    >
                        <RefreshCw size={16} aria-hidden="true" />
                        <span>Refresh Halls</span>
                    </Button>
                </div>
            </header>

            {cinemas.length === 0 ? (
                <div className="cg-halls-empty" role="status">
                    No cinema branches available. Create or clear filters on a cinema branch above to inspect its halls.
                </div>
            ) : (
                <>
                    <div className="cg-halls-toolbar" role="search" aria-label="Filter cinema halls">
                        <div className="cg-halls-select-group">
                            <label htmlFor="hall-cinema-select">Cinema Branch</label>
                            <select
                                id="hall-cinema-select"
                                className="cg-select"
                                value={effectiveCinemaId}
                                onChange={handleCinemaChange}
                            >
                                {cinemas.map((cinema) => (
                                    <option key={cinema._id} value={cinema._id}>
                                        {cinema.name} — {cinema.location}
                                        {cinema.status === "inactive" ? " (Inactive)" : ""}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="cg-halls-search-field">
                            <Input
                                label="Filter Hall / Screen Type"
                                placeholder="e.g. Hall 1, IMAX, Dolby Atmos..."
                                value={screenSearch}
                                onChange={(event) => setScreenSearch(event.target.value)}
                            />
                        </div>

                        <div className="cg-halls-select-group">
                            <label htmlFor="hall-status-filter">Hall Status</label>
                            <select
                                id="hall-status-filter"
                                className="cg-select"
                                value={statusFilter}
                                onChange={handleStatusChange}
                            >
                                <option value="all">All statuses</option>
                                <option value="active">Active only</option>
                                <option value="inactive">Inactive only</option>
                            </select>
                        </div>

                        {(screenSearch.trim() !== "" || statusFilter !== "all") && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    setScreenSearch("");
                                    setStatusFilter("all");
                                }}
                            >
                                <X size={16} aria-hidden="true" />
                                <span>Clear</span>
                            </Button>
                        )}
                    </div>

                    <div className="cg-halls-summary" aria-label="Selected branch hall summary">
                        <span className="cg-hall-summary-pill">
                            Total Halls: <strong>{stats.total}</strong>
                        </span>
                        <span className="cg-hall-summary-pill cg-hall-pill-active">
                            Active: <strong>{stats.active}</strong>
                        </span>
                        <span className="cg-hall-summary-pill cg-hall-pill-inactive">
                            Inactive: <strong>{stats.inactive}</strong>
                        </span>
                    </div>

                    {error && (
                        <div className="cg-cinema-alert cg-cinema-alert-error" role="alert">
                            <span>{error}</span>
                            <Button variant="outline" onClick={handleRefresh}>
                                Retry
                            </Button>
                        </div>
                    )}

                    {loading ? (
                        <div className="cg-cinema-loading" role="status" aria-live="polite">
                            Loading halls for {selectedCinema?.name || "selected cinema"}...
                        </div>
                    ) : (
                        <DataTable columns={columns} rows={visibleHalls} />
                    )}
                </>
            )}
        </section>
    );
}

export default AdminHallListPanel;
