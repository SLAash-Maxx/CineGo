import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
    Building2,
    CalendarDays,
    ChevronDown,
    ChevronUp,
    MapPin,
    Monitor,
    Phone,
    Search,
    X
} from "lucide-react";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import {
    extractApiError,
    getCinemas,
    getHallsByCinema
} from "../services/cinemaService";
import {
    buildShowtimesUrl,
    filterCustomerCinemas
} from "../utils/cinemaHelpers";
import "./CustomerCinemasPage.css";

function CustomerCinemasPage() {
    const [cinemas, setCinemas] = useState([]);
    const [loadedCinemas, setLoadedCinemas] = useState(false);
    const [error, setError] = useState("");
    const [reloadTick, setReloadTick] = useState(0);
    const [search, setSearch] = useState("");
    const [selectedLocation, setSelectedLocation] = useState("all");
    const [expandedCinemaId, setExpandedCinemaId] = useState("");
    const [hallsByCinema, setHallsByCinema] = useState({});
    const [hallErrors, setHallErrors] = useState({});

    useEffect(() => {
        let cancelled = false;

        const loadActiveCinemas = async () => {
            try {
                const response = await getCinemas({ status: "active" });
                if (!cancelled) {
                    const list = Array.isArray(response?.data) ? response.data : [];
                    setCinemas(list);
                    setError("");
                    setLoadedCinemas(true);
                    if (list.length > 0) {
                        setExpandedCinemaId((prev) => prev || list[0]._id);
                    }
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        extractApiError(err, "Unable to load cinema branches right now.")
                    );
                    setCinemas([]);
                    setLoadedCinemas(true);
                }
            }
        };

        loadActiveCinemas();

        return () => {
            cancelled = true;
        };
    }, [reloadTick]);

    useEffect(() => {
        if (!expandedCinemaId || hallsByCinema[expandedCinemaId]) {
            return;
        }

        let cancelled = false;

        const loadBranchHalls = async () => {
            try {
                const response = await getHallsByCinema(expandedCinemaId, {
                    status: "active"
                });
                if (!cancelled) {
                    const list = Array.isArray(response?.data) ? response.data : [];
                    setHallsByCinema((prev) => ({
                        ...prev,
                        [expandedCinemaId]: list
                    }));
                    setHallErrors((prev) => ({ ...prev, [expandedCinemaId]: "" }));
                }
            } catch (err) {
                if (!cancelled) {
                    setHallErrors((prev) => ({
                        ...prev,
                        [expandedCinemaId]: extractApiError(
                            err,
                            "Unable to load halls for this branch."
                        )
                    }));
                }
            }
        };

        loadBranchHalls();

        return () => {
            cancelled = true;
        };
    }, [expandedCinemaId, hallsByCinema]);

    const loading = !loadedCinemas;

    const locations = useMemo(() => {
        const unique = new Set(
            cinemas
                .map((c) => c.location?.trim())
                .filter(Boolean)
        );
        return Array.from(unique).sort((a, b) => a.localeCompare(b));
    }, [cinemas]);

    const filteredCinemas = useMemo(
        () =>
            filterCustomerCinemas(cinemas, {
                search,
                location: selectedLocation
            }),
        [cinemas, search, selectedLocation]
    );

    const hasFilters = search.trim() !== "" || selectedLocation !== "all";

    const handleRetry = () => {
        setLoadedCinemas(false);
        setError("");
        setReloadTick((prev) => prev + 1);
    };

    const handleToggleBranch = (cinemaId) => {
        setExpandedCinemaId((prev) => (prev === cinemaId ? "" : cinemaId));
    };

    const handleRetryHalls = (cinemaId) => {
        setHallErrors((prev) => ({ ...prev, [cinemaId]: "" }));
        setHallsByCinema((prev) => {
            const next = { ...prev };
            delete next[cinemaId];
            return next;
        });
    };

    return (
        <section className="cg-customer-cinemas" aria-labelledby="customer-cinemas-heading">
            <header className="cg-customer-cinemas-hero">
                <div>
                    <span className="cg-customer-cinemas-eyebrow">Our Locations</span>
                    <h1 id="customer-cinemas-heading">CineGo Cinema Branches &amp; Halls</h1>
                    <p className="cg-customer-cinemas-subtitle">
                        Explore our cinema locations across Sri Lanka, view auditorium screen
                        formats, and find the best hall for your next movie.
                    </p>
                </div>
                <div className="cg-customer-cinemas-count" aria-label="Active branch count">
                    <strong>{filteredCinemas.length}</strong>
                    <span>{filteredCinemas.length === 1 ? "Branch" : "Branches"}</span>
                </div>
            </header>

            <div className="cg-customer-cinemas-filters" role="search" aria-label="Filter cinemas">
                <div className="cg-customer-search-field">
                    <Input
                        label="Search Branches"
                        placeholder="Search by cinema name, city, or street address..."
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                    />
                </div>

                <div className="cg-customer-location-field">
                    <label htmlFor="customer-cinema-location">City / Location</label>
                    <select
                        id="customer-cinema-location"
                        className="cg-customer-select"
                        value={selectedLocation}
                        onChange={(event) => setSelectedLocation(event.target.value)}
                    >
                        <option value="all">All locations</option>
                        {locations.map((loc) => (
                            <option key={loc} value={loc}>
                                {loc}
                            </option>
                        ))}
                    </select>
                </div>

                {hasFilters && (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                            setSearch("");
                            setSelectedLocation("all");
                        }}
                    >
                        <X size={16} aria-hidden="true" />
                        <span>Clear</span>
                    </Button>
                )}
            </div>

            {error && (
                <div className="cg-customer-cinemas-error" role="alert">
                    <span>{error}</span>
                    <Button variant="outline" onClick={handleRetry}>
                        Retry
                    </Button>
                </div>
            )}

            {loading ? (
                <div className="cg-customer-cinemas-state" role="status" aria-live="polite">
                    Loading cinema branches...
                </div>
            ) : filteredCinemas.length === 0 ? (
                <div className="cg-customer-cinemas-state" role="status">
                    <Search size={24} aria-hidden="true" />
                    <p>No active cinema branches match your current filter.</p>
                    {hasFilters && (
                        <Button
                            variant="outline"
                            onClick={() => {
                                setSearch("");
                                setSelectedLocation("all");
                            }}
                        >
                            Reset Filters
                        </Button>
                    )}
                </div>
            ) : (
                <div className="cg-customer-cinema-grid">
                    {filteredCinemas.map((cinema) => {
                        const isExpanded = expandedCinemaId === cinema._id;
                        const branchHalls = hallsByCinema[cinema._id];
                        const branchError = hallErrors[cinema._id];
                        const loadingHalls =
                            isExpanded && !branchHalls && !branchError;

                        return (
                            <article key={cinema._id} className="cg-customer-cinema-card">
                                <div className="cg-customer-cinema-card-top">
                                    <div className="cg-customer-cinema-title-row">
                                        <div className="cg-customer-cinema-icon">
                                            <Building2 size={20} aria-hidden="true" />
                                        </div>
                                        <div>
                                            <h2>{cinema.name}</h2>
                                            <span className="cg-customer-location-pill">
                                                {cinema.location}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="cg-customer-card-actions">
                                        <Link
                                            to={buildShowtimesUrl({ cinemaId: cinema._id })}
                                            className="cg-customer-showtimes-link"
                                        >
                                            <CalendarDays size={15} aria-hidden="true" />
                                            <span>Showtimes</span>
                                        </Link>

                                        <Button
                                            variant={isExpanded ? "secondary" : "primary"}
                                            onClick={() => handleToggleBranch(cinema._id)}
                                            aria-expanded={isExpanded}
                                            aria-controls={`cinema-halls-${cinema._id}`}
                                        >
                                            <span>{isExpanded ? "Hide Halls" : "View Halls"}</span>
                                            {isExpanded ? (
                                                <ChevronUp size={16} aria-hidden="true" />
                                            ) : (
                                                <ChevronDown size={16} aria-hidden="true" />
                                            )}
                                        </Button>
                                    </div>
                                </div>

                                <div className="cg-customer-cinema-meta">
                                    <p>
                                        <MapPin size={15} aria-hidden="true" />
                                        <span>{cinema.address}</span>
                                    </p>
                                    <p>
                                        <Phone size={15} aria-hidden="true" />
                                        <span>{cinema.contactNumber}</span>
                                    </p>
                                </div>

                                {isExpanded && (
                                    <div
                                        id={`cinema-halls-${cinema._id}`}
                                        className="cg-customer-halls-drawer"
                                    >
                                        <h3 className="cg-customer-halls-heading">
                                            Available Halls &amp; Screen Formats
                                        </h3>

                                        {branchError ? (
                                            <div className="cg-customer-halls-error" role="alert">
                                                <span>{branchError}</span>
                                                <Button
                                                    variant="outline"
                                                    onClick={() => handleRetryHalls(cinema._id)}
                                                >
                                                    Retry
                                                </Button>
                                            </div>
                                        ) : loadingHalls ? (
                                            <p className="cg-customer-halls-empty" role="status">
                                                Loading auditoriums...
                                            </p>
                                        ) : !branchHalls || branchHalls.length === 0 ? (
                                            <p className="cg-customer-halls-empty">
                                                No active halls listed for this branch yet.
                                            </p>
                                        ) : (
                                            <div className="cg-customer-hall-list">
                                                {branchHalls.map((hall) => (
                                                    <div key={hall._id} className="cg-customer-hall-item">
                                                        <div className="cg-customer-hall-info">
                                                            <Monitor size={16} aria-hidden="true" />
                                                            <strong>{hall.name}</strong>
                                                        </div>
                                                        <div className="cg-customer-hall-tags">
                                                            <span className="cg-customer-screen-badge">
                                                                {hall.screenType}
                                                            </span>
                                                            {typeof hall.capacity === "number" && (
                                                                <span className="cg-customer-capacity-badge">
                                                                    {hall.capacity} seats
                                                                </span>
                                                            )}
                                                            <Link
                                                                to={buildShowtimesUrl({
                                                                    cinemaId: cinema._id,
                                                                    hallId: hall._id
                                                                })}
                                                                className="cg-customer-hall-showtimes-link"
                                                            >
                                                                Showtimes
                                                            </Link>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </article>
                        );
                    })}
                </div>
            )}
        </section>
    );
}

export default CustomerCinemasPage;
