import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Building2,
    DoorOpen,
    Pencil,
    Plus,
    PowerOff,
    RefreshCw,
    RotateCcw,
    Search,
    X
} from "lucide-react";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import Input from "../../../components/ui/Input";
import AdminHallListPanel from "../components/AdminHallListPanel";
import CinemaFormModal from "../components/CinemaFormModal";
import ConfirmDeactivateModal from "../components/ConfirmDeactivateModal";
import {
    deactivateCinema,
    extractApiError,
    getCinemas,
    updateCinema
} from "../services/cinemaService";
import "./AdminCinemasPage.css";

function AdminCinemasPage() {
    const [cinemas, setCinemas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [statusMessage, setStatusMessage] = useState("");
    const [search, setSearch] = useState("");
    const [locationFilter, setLocationFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [activeQuery, setActiveQuery] = useState({
        search: "",
        location: "",
        status: "all"
    });
    const [reloadTick, setReloadTick] = useState(0);
    const [selectedCinemaId, setSelectedCinemaId] = useState("");
    const [formState, setFormState] = useState({
        open: false,
        mode: "create",
        cinema: null,
        sessionKey: 0
    });
    const [deactivateTarget, setDeactivateTarget] = useState(null);
    const [deactivating, setDeactivating] = useState(false);
    const [deactivateError, setDeactivateError] = useState("");
    const [reactivatingId, setReactivatingId] = useState("");

    useEffect(() => {
        let cancelled = false;

        const loadCinemas = async () => {
            try {
                const response = await getCinemas(activeQuery);
                if (!cancelled) {
                    setCinemas(Array.isArray(response?.data) ? response.data : []);
                    setError("");
                }
            } catch (err) {
                if (!cancelled) {
                    setError(extractApiError(err, "Failed to load cinema branches."));
                    setCinemas([]);
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        loadCinemas();

        return () => {
            cancelled = true;
        };
    }, [activeQuery, reloadTick]);

    const triggerRefresh = useCallback(() => {
        setLoading(true);
        setError("");
        setReloadTick((prev) => prev + 1);
    }, []);

    const handleOpenCreate = () => {
        setFormState((prev) => ({
            open: true,
            mode: "create",
            cinema: null,
            sessionKey: prev.sessionKey + 1
        }));
    };

    const handleOpenEdit = useCallback((cinema) => {
        setFormState((prev) => ({
            open: true,
            mode: "edit",
            cinema,
            sessionKey: prev.sessionKey + 1
        }));
    }, []);

    const handleCloseModal = () => {
        setFormState((prev) => ({ ...prev, open: false }));
    };

    const handleCinemaSaved = (savedCinema, mode) => {
        const label = savedCinema?.name ? `"${savedCinema.name}"` : "Cinema branch";
        setStatusMessage(
            mode === "edit"
                ? `${label} updated successfully.`
                : `${label} created successfully.`
        );
        triggerRefresh();
    };

    const handleRequestDeactivate = useCallback((cinema) => {
        setDeactivateError("");
        setDeactivateTarget(cinema);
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
            await deactivateCinema(deactivateTarget._id);
            const label = deactivateTarget.name
                ? `"${deactivateTarget.name}"`
                : "Cinema branch";
            setStatusMessage(`${label} deactivated successfully.`);
            setDeactivateTarget(null);
            triggerRefresh();
        } catch (err) {
            setDeactivateError(
                extractApiError(err, "Failed to deactivate cinema branch.")
            );
        } finally {
            setDeactivating(false);
        }
    };

    const handleViewHalls = useCallback((cinema) => {
        setSelectedCinemaId(cinema._id);
        const section = document.getElementById("admin-halls-section");
        if (section) {
            section.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    }, []);

    const handleReactivateCinema = useCallback(async (cinema) => {
        setReactivatingId(cinema._id);
        setError("");

        try {
            await updateCinema(cinema._id, { status: "active" });
            setStatusMessage(`"${cinema.name}" reactivated successfully.`);
            triggerRefresh();
        } catch (err) {
            setError(
                extractApiError(err, `Failed to reactivate "${cinema.name}".`)
            );
        } finally {
            setReactivatingId("");
        }
    }, [triggerRefresh]);

    const handleSearchSubmit = (event) => {
        event.preventDefault();
        setLoading(true);
        setError("");
        setActiveQuery({
            search,
            location: locationFilter,
            status: statusFilter
        });
    };

    const handleStatusChange = (event) => {
        const nextStatus = event.target.value;
        setStatusFilter(nextStatus);
        setLoading(true);
        setError("");
        setActiveQuery((prev) => ({
            ...prev,
            status: nextStatus
        }));
    };

    const handleResetFilters = () => {
        setSearch("");
        setLocationFilter("");
        setStatusFilter("all");
        setLoading(true);
        setError("");
        setActiveQuery({
            search: "",
            location: "",
            status: "all"
        });
    };

    const hasActiveFilters =
        search.trim() !== "" ||
        locationFilter.trim() !== "" ||
        statusFilter !== "all";

    const stats = useMemo(() => {
        const total = cinemas.length;
        const active = cinemas.filter((item) => item.status === "active").length;
        const inactive = total - active;
        return { total, active, inactive };
    }, [cinemas]);

    const columns = useMemo(
        () => [
            {
                key: "name",
                label: "Cinema Branch",
                render: (row) => (
                    <div className="cg-cinema-name-cell">
                        <Building2 size={16} aria-hidden="true" />
                        <span>{row.name}</span>
                    </div>
                )
            },
            {
                key: "location",
                label: "Location"
            },
            {
                key: "address",
                label: "Address"
            },
            {
                key: "contactNumber",
                label: "Contact Number"
            },
            {
                key: "status",
                label: "Status",
                render: (row) => (
                    <span
                        className={`cg-status-badge cg-status-${row.status}`}
                    >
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
                            variant="secondary"
                            className="cg-row-action-btn"
                            onClick={() => handleViewHalls(row)}
                            aria-label={`View halls for ${row.name}`}
                        >
                            <DoorOpen size={14} aria-hidden="true" />
                            <span>Halls</span>
                        </Button>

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
                                onClick={() => handleReactivateCinema(row)}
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
            handleViewHalls,
            handleOpenEdit,
            handleRequestDeactivate,
            handleReactivateCinema,
            reactivatingId
        ]
    );

    return (
        <section className="cg-admin-cinemas" aria-labelledby="admin-cinemas-heading">
            <header className="cg-admin-cinemas-header">
                <div>
                    <h1 id="admin-cinemas-heading">Cinema &amp; Hall Management</h1>
                    <p className="cg-admin-cinemas-subtitle">
                        View, search, and manage CineGo cinema branches across Sri Lanka.
                    </p>
                </div>

                <div className="cg-admin-cinemas-actions">
                    <Button
                        variant="secondary"
                        onClick={triggerRefresh}
                        disabled={loading}
                    >
                        <RefreshCw size={16} aria-hidden="true" />
                        <span>Refresh</span>
                    </Button>

                    <Button
                        variant="primary"
                        onClick={handleOpenCreate}
                    >
                        <Plus size={16} aria-hidden="true" />
                        <span>Add Cinema</span>
                    </Button>
                </div>
            </header>

            <div className="cg-cinema-stats" aria-label="Cinema branch summary">
                <div className="cg-stat-card">
                    <span className="cg-stat-label">Matching Branches</span>
                    <strong className="cg-stat-value">{stats.total}</strong>
                </div>
                <div className="cg-stat-card">
                    <span className="cg-stat-label">Active</span>
                    <strong className="cg-stat-value cg-stat-active">{stats.active}</strong>
                </div>
                <div className="cg-stat-card">
                    <span className="cg-stat-label">Inactive</span>
                    <strong className="cg-stat-value cg-stat-inactive">{stats.inactive}</strong>
                </div>
            </div>

            <form
                className="cg-cinema-filters"
                onSubmit={handleSearchSubmit}
                role="search"
                aria-label="Filter cinema branches"
            >
                <div className="cg-filter-field">
                    <Input
                        label="Search"
                        placeholder="Search by name, city, or address..."
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                    />
                </div>

                <div className="cg-filter-field">
                    <Input
                        label="Location"
                        placeholder="e.g. Colombo, Kandy, Galle"
                        value={locationFilter}
                        onChange={(event) => setLocationFilter(event.target.value)}
                    />
                </div>

                <div className="cg-filter-field cg-filter-select-group">
                    <label htmlFor="cinema-status-filter">Status</label>
                    <select
                        id="cinema-status-filter"
                        className="cg-select"
                        value={statusFilter}
                        onChange={handleStatusChange}
                    >
                        <option value="all">All statuses</option>
                        <option value="active">Active only</option>
                        <option value="inactive">Inactive only</option>
                    </select>
                </div>

                <div className="cg-filter-buttons">
                    <Button type="submit" variant="primary" disabled={loading}>
                        <Search size={16} aria-hidden="true" />
                        <span>Search</span>
                    </Button>

                    {hasActiveFilters && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleResetFilters}
                            disabled={loading}
                        >
                            <X size={16} aria-hidden="true" />
                            <span>Clear</span>
                        </Button>
                    )}
                </div>
            </form>

            {statusMessage && (
                <div className="cg-cinema-alert cg-cinema-alert-success" role="status" aria-live="polite">
                    <span>{statusMessage}</span>
                    <Button
                        variant="outline"
                        className="cg-row-action-btn"
                        onClick={() => setStatusMessage("")}
                        aria-label="Dismiss notification"
                    >
                        <X size={14} aria-hidden="true" />
                    </Button>
                </div>
            )}

            {error && (
                <div className="cg-cinema-alert cg-cinema-alert-error" role="alert">
                    <span>{error}</span>
                    <Button variant="outline" onClick={triggerRefresh}>
                        Retry
                    </Button>
                </div>
            )}

            {loading ? (
                <div className="cg-cinema-loading" role="status" aria-live="polite">
                    Loading cinema branches...
                </div>
            ) : (
                <DataTable columns={columns} rows={cinemas} />
            )}

            <AdminHallListPanel
                cinemas={cinemas}
                selectedCinemaId={selectedCinemaId}
                onSelectCinema={setSelectedCinemaId}
            />

            <CinemaFormModal
                key={`${formState.mode}-${formState.cinema?._id || "new"}-${formState.sessionKey}`}
                open={formState.open}
                mode={formState.mode}
                initialData={formState.cinema}
                onClose={handleCloseModal}
                onSaved={handleCinemaSaved}
            />

            <ConfirmDeactivateModal
                open={Boolean(deactivateTarget)}
                title="Deactivate Cinema Branch"
                itemName={deactivateTarget?.name || ""}
                description="This sets the cinema branch to inactive instead of deleting it, preserving existing halls, showtimes, and booking history."
                confirmLabel="Deactivate Cinema"
                submitting={deactivating}
                error={deactivateError}
                onConfirm={handleConfirmDeactivate}
                onClose={handleCloseDeactivate}
            />
        </section>
    );
}

export default AdminCinemasPage;
