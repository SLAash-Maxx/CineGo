import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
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

const isSafeExternalUrl = (value) => {
    if (!value) {
        return false;
    }
    try {
        const parsed = new URL(value);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
};

const getTitleInitials = (title = "") => {
    return title
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0]?.toUpperCase() || "")
        .join("") || "CG";
};

function MoviePosterCard({ movie }) {
    const [posterFailed, setPosterFailed] = useState(false);
    const releaseText = formatReleaseDate(movie.releaseDate);
    const hasTrailer = isSafeExternalUrl(movie.trailerUrl);

    return (
        <article className="movie-card">
            <div className="movie-card-poster-wrap">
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

                {STATUS_LABELS[movie.status] && (
                    <span className={`movie-card-status movie-card-status-${movie.status}`}>
                        {STATUS_LABELS[movie.status]}
                    </span>
                )}
            </div>

            <div className="movie-card-body">
                <h2 className="movie-card-title">{movie.title}</h2>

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
                        to={`/showtimes?movieId=${movie._id}`}
                        className="movie-card-link movie-card-link-primary"
                    >
                        View Showtimes
                    </Link>

                    {hasTrailer && (
                        <a
                            href={movie.trailerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="movie-card-link movie-card-link-secondary"
                        >
                            Trailer
                        </a>
                    )}
                </div>
            </div>
        </article>
    );
}

function CustomerMoviesPage() {
    const [movies, setMovies] = useState([]);
    const [knownGenres, setKnownGenres] = useState([]);
    const [statusFilter, setStatusFilter] = useState("");
    const [genreFilter, setGenreFilter] = useState("");
    const [searchInput, setSearchInput] = useState("");
    const [appliedSearch, setAppliedSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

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

    const handleSearchSubmit = (event) => {
        event.preventDefault();
        setAppliedSearch(searchInput.trim());
    };

    const handleResetFilters = () => {
        setStatusFilter("");
        setGenreFilter("");
        setSearchInput("");
        setAppliedSearch("");
    };

    const hasActiveFilters = Boolean(statusFilter || genreFilter || appliedSearch);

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

                <div className="customer-movies-tabs" role="group" aria-label="Filter movies by status">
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

            {!loading && !error && movies.length === 0 && (
                <div className="customer-movies-state">
                    <span>No movies match your current filters.</span>
                    {hasActiveFilters && (
                        <Button variant="outline" onClick={handleResetFilters}>
                            Clear Filters
                        </Button>
                    )}
                </div>
            )}

            {!loading && !error && movies.length > 0 && (
                <>
                    <div className="customer-movies-count">
                        Showing {movies.length} {movies.length === 1 ? "movie" : "movies"}
                    </div>

                    <div className="customer-movies-grid">
                        {movies.map((movie) => (
                            <MoviePosterCard key={movie._id} movie={movie} />
                        ))}
                    </div>
                </>
            )}
        </section>
    );
}

export default CustomerMoviesPage;