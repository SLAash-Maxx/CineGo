import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Monitor,
    Pencil,
    Plus,
    PowerOff,
    RefreshCw,
    RotateCcw,
    X
} from "lucide-react";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import Input from "../../../components/ui/Input";
import ConfirmDeactivateModal from "./ConfirmDeactivateModal";
import HallFormModal from "./HallFormModal";
import {
    deactivateHall,
    extractApiError,
    getHallsByCinema,
    updateHall
} from "../services/cinemaService";
import "./AdminHallListPanel.css";

function AdminHallListPanel({
    cinemas = [],
    selectedCinemaId = "",
    onSelectCinema
}) {
    const [halls, setHalls] = useState([]);
    const [loadedKey, setLoadedKey] = useState("");
    const [error, setError] = useState("");
    const [statusMessage, setStatusMessage] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [screenSearch, setScreenSearch] = useState("");
    const [reloadTick, setReloadTick] = useState(0);
    const [formState, setFormState] = useState({
        open: false,
        mode: "create",
        hall: null,
        sessionKey: 0
    });
    const [deactivateTarget, setDeactivateTarget] = useState(null);
    const [deactivating, setDeactivating] = useState(false);
    const [deactivateError, setDeactivateError] = useState("");
    const [reactivatingId, setReactivatingId] = useState("");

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

    const hasActiveCinema = useMemo(
        () => cinemas.some((c) => c.status === "active"),
        [cinemas]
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

    const handleRefresh = useCallback(() => {
        setError("");
        setReloadTick((prev) => prev + 1);
    }, []);

    const handleOpenCreate = () => {
        setFormState((prev) => ({
            open: true,
            mode: "create",
            hall: null,
            sessionKey: prev.sessionKey + 1
        }));
    };

    const handleOpenEdit = useCallback((hall) => {
        setFormState((prev) => ({
            open: true,
            mode: "edit",
            hall,
            sessionKey: prev.sessionKey + 1
        }));
    }, []);

    const handleCloseForm = () => {
        setFormState((prev) => ({ ...prev, open: false }));
    };

    const handleHallSaved = (savedHall, mode) => {
        const label = savedHall?.name ? `"${savedHall.name}"` : "Hall";
        setStatusMessage(
            mode === "edit"
                ? `${label} updated successfully.`
                : `${label} created successfully.`
        );
        if (savedHall?.cinemaId && savedHall.cinemaId !== effectiveCinemaId && onSelectCinema) {
            onSelectCinema(savedHall.cinemaId);
        }
        handleRefresh();
    };

    const handleRequestDeactivate = useCallback((hall) => {
        setDeactivateError("");
        setDeactivateTarget(hall);
    }, []);

    const handleCloseDeactivate = () => {
        if (!deactivating) {
            setDeactivateTarget(null);
            setDeactivateError("");
        }
    };

    const handleConfirmDeactivate = async () => {
        if (!deactivateTarget) return;

        setDeactivating(true);
        setDeactivateError("");

        try {
            await deactivateHall(deactivateTarget._id);
            const label = deactivateTarget.name ? `"${deactivateTarget.name}"` : "Hall";
            setStatusMessage(`${label} deactivated successfully.`);
            setDeactivateTarget(null);
            handleRefresh();
        } catch (err) {
            setDeactivateError(extractApiError(err, "Failed to deactivate hall."));
        } finally {
            setDeactivating(false);
        }
    };

    const handleReactivateHall = useCallback(async (hall) => {
        setReactivatingId(hall._id);
        setError("");

        try {
            await updateHall(hall._id, { status: "active" });
            setStatusMessage(`"${hall.name}" reactivated successfully.`);
            handleRefresh();
        } catch (err) {
            setError(extractApiError(err, `Failed to reactivate "${hall.name}".`));
        } finally {
            setReactivatingId("");
        }
    }, [handleRefresh]);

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
            },
            {
                key: "actions",
                label: "Actions",
                render: (row) => (
                    <div className="cg-row-actions">
                        <Button
                            variant="outline"
                            className="cg-row-action-btn"
                            onClick={() => handleOpenEdit(row)}
                            aria-label={`Edit ${row.name}`}
                        >
                            <Pencil size={14} aria-hidden="true" />
                            <span>Edit</span>
                        </Button>

                        {row.status === "active" ? (
                            <Button
                                variant="danger"
                                className="cg-row-action-btn"
                                onClick={() => handleRequestDeactivate(row)}
                                aria-label={`Deactivate ${row.name}`}
                            >
                                <PowerOff size={14} aria-hidden="true" />
                                <span>Deactivate</span>
                            </Button>
                        ) : (
                            <Button
                                variant="secondary"
                                className="cg-row-action-btn"
                                onClick={() => handleReactivateHall(row)}
                                disabled={reactivatingId === row._id}
                                aria-label={`Reactivate ${row.name}`}
                            >
                                <RotateCcw size={14} aria-hidden="true" />
                                <span>
                                    {reactivatingId === row._id
                                        ? "Activating..."
                                        : "Activate"}
                                </span>
                            </Button>
                        )}
                    </div>
                )
            }
        ],
        [
            handleOpenEdit,
            handleRequestDeactivate,
            handleReactivateHall,
            reactivatingId
        ]
    );

    const handleCinemaChange = (event) => {
        const nextId = event.target.value;
        setError("");
        setStatusMessage("");
        if (onSelectCinema) {
            onSelectCinema(nextId);
        }
    };

    const handleStatusChange = (event) => {
        setError("");
        setStatusFilter(event.target.value);
    };

    const defaultModalCinemaId =
        selectedCinema?.status === "active"
            ? selectedCinema._id
            : cinemas.find((c) => c.status === "active")?._id || "";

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
                            ? `Managing halls for ${selectedCinema.name} (${selectedCinema.location}).`
                            : "Select a cinema branch to view and manage its auditoriums."}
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

                    <Button
                        variant="primary"
                        onClick={handleOpenCreate}
                        disabled={!hasActiveCinema}
                    >
                        <Plus size={16} aria-hidden="true" />
                        <span>Add Hall</span>
                    </Button>
                </div>
            </header>

            {cinemas.length === 0 ? (
                <div className="cg-halls-empty" role="status">
                    No cinema branches available. Create or clear filters on a cinema branch above to manage its halls.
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

                    {statusMessage && (
                        <div className="cg-cinema-alert cg-cinema-alert-success" role="status" aria-live="polite">
                            <span>{statusMessage}</span>
                            <Button
                                variant="outline"
                                className="cg-row-action-btn"
                                onClick={() => setStatusMessage("")}
                                aria-label="Dismiss hall notification"
                            >
                                <X size={14} aria-hidden="true" />
                            </Button>
                        </div>
                    )}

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

            <HallFormModal
                key={`${formState.mode}-${formState.hall?._id || "new"}-${formState.sessionKey}`}
                open={formState.open}
                mode={formState.mode}
                initialData={formState.hall}
                cinemas={cinemas}
                defaultCinemaId={defaultModalCinemaId}
                onClose={handleCloseForm}
                onSaved={handleHallSaved}
            />

            <ConfirmDeactivateModal
                open={Boolean(deactivateTarget)}
                title="Deactivate Hall"
                itemName={deactivateTarget?.name || ""}
                description="This sets the hall to inactive instead of deleting it, preserving physical seats, showtimes, and booking history."
                confirmLabel="Deactivate Hall"
                submitting={deactivating}
                error={deactivateError}
                onConfirm={handleConfirmDeactivate}
                onClose={handleCloseDeactivate}
            />
        </section>
    );
}

export default AdminHallListPanel;
