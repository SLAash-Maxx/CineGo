import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import { getMovies } from "../services/movieService";
import {
    CUSTOMER_SORT_OPTIONS,
    CUSTOMER_STATUS_TABS,
    extractUniqueGenres,
    extractUniqueLanguages,
    filterAndSortMovies,
    formatDuration,
    formatReleaseDate,
    getTitleInitials,
    MOVIE_STATUS_LABELS
} from "../utils/movieUtils";
import "./CustomerMoviesPage.css";

const VALID_STATUSES = new Set(CUSTOMER_STATUS_TABS.map((tab) => tab.value));
const VALID_SORTS = new Set(CUSTOMER_SORT_OPTIONS.map((option) => option.value));
const CATALOG_SKELETON_ITEMS = [1, 2, 3, 4];

function MovieCatalogSkeleton() {
    return (
        <div
            className="customer-movies-grid"
            role="status"
            aria-busy="true"
            aria-label="Loading movies"
        >
            {CATALOG_SKELETON_ITEMS.map((item) => (
                <div key={item} className="movie-skeleton-card" aria-hidden="true">
                    <div className="movie-skeleton-poster movie-shimmer" />
                    <div className="movie-skeleton-body">
                        <div className="movie-skeleton-line movie-skeleton-title movie-shimmer" />
                        <div className="movie-skeleton-line movie-skeleton-sub movie-shimmer" />
                        <div className="movie-skeleton-tags">
                            <span className="movie-skeleton-pill movie-shimmer" />
                            <span className="movie-skeleton-pill movie-shimmer" />
                        </div>
                        <div className="movie-skeleton-actions">
                            <span className="movie-skeleton-btn movie-shimmer" />
                            <span className="movie-skeleton-btn movie-shimmer" />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}

function MoviePosterCard({ movie }) {
    const [failedUrl, setFailedUrl] = useState("");
    const posterFailed = Boolean(movie.posterUrl && failedUrl === movie.posterUrl);
    const releaseText = formatReleaseDate(movie.releaseDate, {
        month: "short",
        fallback: ""
    });
    const detailsPath = `/movies/${movie._id}`;
    const genreLine = Array.isArray(movie.genre) ? movie.genre.slice(0, 3).join(", ") : "";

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
                            onError={() => setFailedUrl(movie.posterUrl)}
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

                {MOVIE_STATUS_LABELS[movie.status] && (
                    <span className={`movie-card-status movie-card-status-${movie.status}`}>
                        {MOVIE_STATUS_LABELS[movie.status]}
                    </span>
                )}
            </div>

            <div className="movie-card-body">
                <h2 className="movie-card-title">
                    <Link to={detailsPath} className="movie-card-title-link">
                        {movie.title}
                    </Link>
                </h2>

                {genreLine && <p className="movie-card-genre-line">{genreLine}</p>}

                <div className="movie-card-tags">
                    <span className="movie-card-tag">{formatDuration(movie.duration)}</span>
                    {movie.language && (
                        <span className="movie-card-tag">{movie.language}</span>
                    )}
                    {releaseText && (
                        <span className="movie-card-tag">{releaseText}</span>
                    )}
                </div>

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
    const [refreshKey, setRefreshKey] = useState(0);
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

    useEffect(() => {
        let cancelled = false;
        const controller = new AbortController();

        const fetchMovies = async () => {
            try {
                const list = await getMovies(
                    {
                        status: statusFilter,
                        genre: genreFilter,
                        search: appliedSearch
                    },
                    { signal: controller.signal }
                );
                if (!cancelled) {
                    setMovies(list);
                    setKnownGenres((prev) => extractUniqueGenres(list, prev));
                    setKnownLanguages((prev) => extractUniqueLanguages(list, prev));
                    setError("");
                    setLoading(false);
                }
            } catch (err) {
                if (!cancelled && err?.code !== "ERR_CANCELED") {
                    const message =
                        err?.response?.data?.message ||
                        "Unable to load movies right now. Please try again.";
                    setError(message);
                    setLoading(false);
                }
            }
        };

        fetchMovies();

        return () => {
            cancelled = true;
            controller.abort();
        };
    }, [statusFilter, genreFilter, appliedSearch, refreshKey]);

    const displayedMovies = useMemo(
        () => filterAndSortMovies(movies, { language: languageFilter, sortBy }),
        [movies, languageFilter, sortBy]
    );

    const handleRetry = () => {
        setLoading(true);
        setError("");
        setRefreshKey((prev) => prev + 1);
    };

    const handleStatusChange = (nextStatus) => {
        if (nextStatus !== statusFilter) {
            setLoading(true);
            setError("");
            setStatusFilter(nextStatus);
        }
    };

    const handleGenreChange = (nextGenre) => {
        if (nextGenre !== genreFilter) {
            setLoading(true);
            setError("");
            setGenreFilter(nextGenre);
        }
    };

    const handleSearchSubmit = (event) => {
        event.preventDefault();
        const trimmed = searchInput.trim();
        if (trimmed !== appliedSearch) {
            setLoading(true);
            setError("");
            setAppliedSearch(trimmed);
        }
    };

    const handleResetFilters = () => {
        const willRefetch = Boolean(statusFilter || genreFilter || appliedSearch);
        setStatusFilter("");
        setGenreFilter("");
        setLanguageFilter("");
        setSearchInput("");
        setAppliedSearch("");
        setSortBy("release_desc");
        if (willRefetch) {
            setLoading(true);
            setError("");
        }
    };

    const activeFilterChips = [];
    if (statusFilter) {
        activeFilterChips.push({
            key: "status",
            label: `Status: ${MOVIE_STATUS_LABELS[statusFilter] || statusFilter}`,
            onRemove: () => handleStatusChange("")
        });
    }
    if (genreFilter) {
        activeFilterChips.push({
            key: "genre",
            label: `Genre: ${genreFilter}`,
            onRemove: () => handleGenreChange("")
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
                setLoading(true);
                setError("");
                setAppliedSearch("");
            }
        });
    }

    const hasActiveFilters =
        activeFilterChips.length > 0 || sortBy !== "release_desc";

    return (
        <section className="customer-movies-page" aria-labelledby="customer-movies-heading">
            <div className="customer-movies-shell">
                <div className="customer-movies-hero">
                    <div>
                        <span className="customer-movies-eyebrow">DISCOVER</span>
                        <h1 id="customer-movies-heading" className="customer-movies-title">
                            Movies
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
                        {CUSTOMER_STATUS_TABS.map((tab) => (
                            <button
                                key={tab.value || "all"}
                                type="button"
                                className={`customer-movies-tab ${
                                    statusFilter === tab.value ? "customer-movies-tab-active" : ""
                                }`}
                                aria-pressed={statusFilter === tab.value}
                                onClick={() => handleStatusChange(tab.value)}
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
                        placeholder="Search movies by title, synopsis, or language..."
                        value={searchInput}
                        onChange={(event) => setSearchInput(event.target.value)}
                    />

                    <div className="customer-movies-select-group">
                        <label htmlFor="customer-movie-genre-filter">Genre</label>
                        <select
                            id="customer-movie-genre-filter"
                            className="customer-movies-select"
                            value={genreFilter}
                            onChange={(event) => handleGenreChange(event.target.value)}
                        >
                            <option value="">All genres</option>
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
                            <option value="">All languages</option>
                            {knownLanguages.map((language) => (
                                <option key={language} value={language}>
                                    {language}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="customer-movies-filter-actions">
                        <Button type="submit" variant="primary" className="customer-movies-btn-primary">
                            Search
                        </Button>
                        {hasActiveFilters && (
                            <Button
                                type="button"
                                variant="outline"
                                className="customer-movies-btn-outline"
                                onClick={handleResetFilters}
                            >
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

                {loading && <MovieCatalogSkeleton />}

                {!loading && error && (
                    <div className="customer-movies-state customer-movies-state-error" role="alert">
                        <h2 className="customer-movies-state-title">Could not load movies</h2>
                        <p className="customer-movies-state-text">{error}</p>
                        <Button variant="secondary" onClick={handleRetry}>
                            Try Again
                        </Button>
                    </div>
                )}

                {!loading && !error && displayedMovies.length === 0 && (
                    <div className="customer-movies-state">
                        <h2 className="customer-movies-state-title">No movies found</h2>
                        <p className="customer-movies-state-text">
                            {hasActiveFilters
                                ? "No movies match your current search or filter criteria."
                                : "There are no movies listed in the catalog right now."}
                        </p>
                        {hasActiveFilters && (
                            <Button
                                variant="outline"
                                className="customer-movies-btn-outline"
                                onClick={handleResetFilters}
                            >
                                Clear Filters
                            </Button>
                        )}
                    </div>
                )}

                {!loading && !error && displayedMovies.length > 0 && (
                    <>
                        <div className="customer-movies-toolbar">
                            <div className="customer-movies-count">
                                {displayedMovies.length}{" "}
                                {displayedMovies.length === 1 ? "movie" : "movies"} found
                            </div>

                            <div className="customer-movies-sort">
                                <label htmlFor="customer-movie-sort">Sort by</label>
                                <select
                                    id="customer-movie-sort"
                                    className="customer-movies-select customer-movies-sort-select"
                                    value={sortBy}
                                    onChange={(event) => setSortBy(event.target.value)}
                                >
                                    {CUSTOMER_SORT_OPTIONS.map((option) => (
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
            </div>
        </section>
    );
}

export default CustomerMoviesPage;