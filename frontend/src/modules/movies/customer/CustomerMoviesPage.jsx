import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import { getMovies } from "../services/movieService";
import "./CustomerMoviesPage.css";

const STATUS_TABS = [
    { value: "", label: "All Movies" },
    { value: "now_showing", label: "Now Showing" },
    { value: "coming_soon", label: "Coming Soon" }
];

const STATUS_LABELS = {
    now_showing: "Now Showing",
    coming_soon: "Coming Soon"
};

const SORT_OPTIONS = [
    { value: "release_desc", label: "Newest Releases" },
    { value: "title_asc", label: "Title (A-Z)" },
    { value: "title_desc", label: "Title (Z-A)" },
    { value: "duration_asc", label: "Shortest Duration" },
    { value: "duration_desc", label: "Longest Duration" }
];

const VALID_STATUSES = new Set(STATUS_TABS.map((tab) => tab.value));
const VALID_SORTS = new Set(SORT_OPTIONS.map((option) => option.value));

const formatReleaseDate = (value) => {
    if (!value) {
        return "";
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return "";
    }
    return new Intl.DateTimeFormat("en-LK", {
        timeZone: "Asia/Colombo",
        year: "numeric",
        month: "short",
        day: "numeric"
    }).format(parsed);
};

const getTitleInitials = (title = "") => {
    return (
        title
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((word) => word[0]?.toUpperCase() || "")
            .join("") || "CG"
    );
};

const toTimestamp = (value) => {
    if (!value) {
        return 0;
    }
    const time = new Date(value).getTime();
    return Number.isNaN(time) ? 0 : time;
};

function MoviePosterCard({ movie }) {
    const [posterFailed, setPosterFailed] = useState(false);
    const releaseText = formatReleaseDate(movie.releaseDate);
    const detailsPath = `/movies/${movie._id}`;

    return (
        <article className="movie-card">
            <div className="movie-card-poster-wrap">
                <Link to={detailsPath} className="movie-card-poster-link">
                    {movie.posterUrl && !posterFailed ? (
                        <img
                            src={movie.posterUrl}
                            alt={movie.title}
                            className="movie-card-poster"
                            loading="lazy"
                            onError={() => setPosterFailed(true)}
                        />
                    ) : (
                        <div className="movie-card-poster-fallback">
                            <span className="movie-card-poster-initials">
                                {getTitleInitials(movie.title)}
                            </span>
                            <span>No Poster Available</span>
                        </div>
                    )}
                </Link>

                {STATUS_LABELS[movie.status] && (
                    <span className={`movie-card-status movie-card-status-${movie.status}`}>
                        {STATUS_LABELS[movie.status]}
                    </span>
                )}
            </div>

            <div className="movie-card-body">
                <h2 className="movie-card-title">
                    <Link to={detailsPath} className="movie-card-title-link">
                        {movie.title}
                    </Link>
                </h2>

                <div className="movie-card-meta">
                    <span>{movie.language}</span>
                    <span>•</span>
                    <span>{movie.duration} min</span>
                    {releaseText && (
                        <>
                            <span>•</span>
                            <span>{releaseText}</span>
                        </>
                    )}
                </div>

                {Array.isArray(movie.genre) && movie.genre.length > 0 && (
                    <div className="movie-card-genres">
                        {movie.genre.map((item) => (
                            <span key={item} className="movie-card-genre-pill">
                                {item}
                            </span>
                        ))}
                    </div>
                )}

                <p className="movie-card-desc">{movie.description}</p>

                <div className="movie-card-actions">
                    <Link
                        to={detailsPath}
                        className="movie-card-link movie-card-link-secondary"
                    >
                        Details
                    </Link>

                    <Link
                        to={`/showtimes?movieId=${movie._id}`}
                        className="movie-card-link movie-card-link-primary"
                    >
                        Showtimes
                    </Link>
                </div>
            </div>
        </article>
    );
}

function CustomerMoviesPage() {
    const [searchParams, setSearchParams] = useSearchParams();

    const initialStatus = VALID_STATUSES.has(searchParams.get("status") || "")
        ? searchParams.get("status") || ""
        : "";
    const initialSort = VALID_SORTS.has(searchParams.get("sort") || "")
        ? searchParams.get("sort")
        : "release_desc";
    const initialSearch = searchParams.get("search") || "";

    const [movies, setMovies] = useState([]);
    const [knownGenres, setKnownGenres] = useState([]);
    const [knownLanguages, setKnownLanguages] = useState([]);
    const [statusFilter, setStatusFilter] = useState(initialStatus);
    const [genreFilter, setGenreFilter] = useState(searchParams.get("genre") || "");
    const [languageFilter, setLanguageFilter] = useState(searchParams.get("language") || "");
    const [searchInput, setSearchInput] = useState(initialSearch);
    const [appliedSearch, setAppliedSearch] = useState(initialSearch);
    const [sortBy, setSortBy] = useState(initialSort);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const nextParams = new URLSearchParams();
        if (statusFilter) {
            nextParams.set("status", statusFilter);
        }
        if (genreFilter) {
            nextParams.set("genre", genreFilter);
        }
        if (languageFilter) {
            nextParams.set("language", languageFilter);
        }
        if (appliedSearch) {
            nextParams.set("search", appliedSearch);
        }
        if (sortBy && sortBy !== "release_desc") {
            nextParams.set("sort", sortBy);
        }
        setSearchParams(nextParams, { replace: true });
    }, [statusFilter, genreFilter, languageFilter, appliedSearch, sortBy, setSearchParams]);

    const loadMovies = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const list = await getMovies({
                status: statusFilter,
                genre: genreFilter,
                search: appliedSearch
            });
            setMovies(list);

            setKnownGenres((prev) => {
                const merged = new Set(prev);
                list.forEach((movie) => {
                    if (Array.isArray(movie.genre)) {
                        movie.genre.forEach((item) => {
                            if (item) {
                                merged.add(item);
                            }
                        });
                    }
                });
                return Array.from(merged).sort((a, b) => a.localeCompare(b));
            });

            setKnownLanguages((prev) => {
                const merged = new Set(prev);
                list.forEach((movie) => {
                    if (movie.language) {
                        merged.add(movie.language.trim());
                    }
                });
                return Array.from(merged).sort((a, b) => a.localeCompare(b));
            });
        } catch (err) {
            const message =
                err?.response?.data?.message ||
                "Unable to load movies right now. Please try again.";
            setError(message);
        } finally {
            setLoading(false);
        }
    }, [statusFilter, genreFilter, appliedSearch]);

    useEffect(() => {
        loadMovies();
    }, [loadMovies]);

    const displayedMovies = useMemo(() => {
        const filtered = languageFilter
            ? movies.filter(
                  (movie) =>
                      (movie.language || "").trim().toLowerCase() ===
                      languageFilter.toLowerCase()
              )
            : movies;

        const sorted = [...filtered];
        sorted.sort((a, b) => {
            switch (sortBy) {
                case "title_asc":
                    return (a.title || "").localeCompare(b.title || "");
                case "title_desc":
                    return (b.title || "").localeCompare(a.title || "");
                case "duration_asc":
                    return (Number(a.duration) || 0) - (Number(b.duration) || 0);
                case "duration_desc":
                    return (Number(b.duration) || 0) - (Number(a.duration) || 0);
                case "release_desc":
                default:
                    return toTimestamp(b.releaseDate) - toTimestamp(a.releaseDate);
            }
        });
        return sorted;
    }, [movies, languageFilter, sortBy]);

    const handleSearchSubmit = (event) => {
        event.preventDefault();
        setAppliedSearch(searchInput.trim());
    };

    const handleResetFilters = () => {
        setStatusFilter("");
        setGenreFilter("");
        setLanguageFilter("");
        setSearchInput("");
        setAppliedSearch("");
        setSortBy("release_desc");
    };

    const activeFilterChips = [];
    if (statusFilter) {
        activeFilterChips.push({
            key: "status",
            label: `Status: ${STATUS_LABELS[statusFilter] || statusFilter}`,
            onRemove: () => setStatusFilter("")
        });
    }
    if (genreFilter) {
        activeFilterChips.push({
            key: "genre",
            label: `Genre: ${genreFilter}`,
            onRemove: () => setGenreFilter("")
        });
    }
    if (languageFilter) {
        activeFilterChips.push({
            key: "language",
            label: `Language: ${languageFilter}`,
            onRemove: () => setLanguageFilter("")
        });
    }
    if (appliedSearch) {
        activeFilterChips.push({
            key: "search",
            label: `Search: "${appliedSearch}"`,
            onRemove: () => {
                setSearchInput("");
                setAppliedSearch("");
            }
        });
    }

    const hasActiveFilters =
        activeFilterChips.length > 0 || sortBy !== "release_desc";

    return (
        <section className="customer-movies-page" aria-labelledby="customer-movies-heading">
            <div className="customer-movies-hero">
                <div>
                    <h1 id="customer-movies-heading" className="customer-movies-title">
                        Browse Movies
                    </h1>
                    <p className="customer-movies-subtitle">
                        Explore movies now showing and coming soon at CineGo theatres.
                    </p>
                </div>

                <div
                    className="customer-movies-tabs"
                    role="group"
                    aria-label="Filter movies by status"
                >
                    {STATUS_TABS.map((tab) => (
                        <button
                            key={tab.value || "all"}
                            type="button"
                            className={`customer-movies-tab ${
                                statusFilter === tab.value ? "customer-movies-tab-active" : ""
                            }`}
                            aria-pressed={statusFilter === tab.value}
                            onClick={() => setStatusFilter(tab.value)}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            <form className="customer-movies-filters" onSubmit={handleSearchSubmit}>
                <Input
                    label="Search Movies"
                    type="search"
                    placeholder="Search by title, synopsis, or language..."
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                />

                <div className="customer-movies-select-group">
                    <label htmlFor="customer-movie-genre-filter">Genre</label>
                    <select
                        id="customer-movie-genre-filter"
                        className="customer-movies-select"
                        value={genreFilter}
                        onChange={(event) => setGenreFilter(event.target.value)}
                    >
                        <option value="">All Genres</option>
                        {knownGenres.map((genre) => (
                            <option key={genre} value={genre}>
                                {genre}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="customer-movies-select-group">
                    <label htmlFor="customer-movie-language-filter">Language</label>
                    <select
                        id="customer-movie-language-filter"
                        className="customer-movies-select"
                        value={languageFilter}
                        onChange={(event) => setLanguageFilter(event.target.value)}
                    >
                        <option value="">All Languages</option>
                        {knownLanguages.map((language) => (
                            <option key={language} value={language}>
                                {language}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="customer-movies-filter-actions">
                    <Button type="submit" variant="primary">
                        Search
                    </Button>
                    {hasActiveFilters && (
                        <Button type="button" variant="outline" onClick={handleResetFilters}>
                            Reset
                        </Button>
                    )}
                </div>
            </form>

            {activeFilterChips.length > 0 && (
                <div className="customer-movies-active-filters" aria-label="Active filters">
                    {activeFilterChips.map((chip) => (
                        <button
                            key={chip.key}
                            type="button"
                            className="customer-movies-filter-chip"
                            onClick={chip.onRemove}
                            aria-label={`Remove ${chip.label}`}
                        >
                            <span>{chip.label}</span>
                            <span className="customer-movies-chip-close" aria-hidden="true">
                                ×
                            </span>
                        </button>
                    ))}
                </div>
            )}

            {loading && (
                <div className="customer-movies-state" role="status" aria-live="polite">
                    Loading movies...
                </div>
            )}

            {!loading && error && (
                <div className="customer-movies-state customer-movies-state-error" role="alert">
                    <span>{error}</span>
                    <Button variant="secondary" onClick={loadMovies}>
                        Try Again
                    </Button>
                </div>
            )}

            {!loading && !error && displayedMovies.length === 0 && (
                <div className="customer-movies-state">
                    <span>No movies match your current filters.</span>
                    {hasActiveFilters && (
                        <Button variant="outline" onClick={handleResetFilters}>
                            Clear Filters
                        </Button>
                    )}
                </div>
            )}

            {!loading && !error && displayedMovies.length > 0 && (
                <>
                    <div className="customer-movies-toolbar">
                        <div className="customer-movies-count">
                            Showing {displayedMovies.length}{" "}
                            {displayedMovies.length === 1 ? "movie" : "movies"}
                        </div>

                        <div className="customer-movies-sort">
                            <label htmlFor="customer-movie-sort">Sort by</label>
                            <select
                                id="customer-movie-sort"
                                className="customer-movies-select customer-movies-sort-select"
                                value={sortBy}
                                onChange={(event) => setSortBy(event.target.value)}
                            >
                                {SORT_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="customer-movies-grid">
                        {displayedMovies.map((movie) => (
                            <MoviePosterCard key={movie._id} movie={movie} />
                        ))}
                    </div>
                </>
            )}
        </section>
    );
}

export default CustomerMoviesPage;