import { useCallback, useEffect, useMemo, useState } from "react";
import DataTable from "../../../components/ui/DataTable";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import { createMovie, getMovies } from "../services/movieService";
import MovieFormModal from "./MovieFormModal";
import "./AdminMoviesPage.css";

const STATUS_LABELS = {
    now_showing: "Now Showing",
    coming_soon: "Coming Soon",
    inactive: "Inactive"
};

const formatReleaseDate = (value) => {
    if (!value) {
        return "-";
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return "-";
    }
    return new Intl.DateTimeFormat("en-LK", {
        timeZone: "Asia/Colombo",
        year: "numeric",
        month: "short",
        day: "numeric"
    }).format(parsed);
};

function MoviePosterThumb({ posterUrl, title }) {
    const [failed, setFailed] = useState(false);

    if (!posterUrl || failed) {
        return (
            <div className="admin-movie-thumb-fallback" aria-hidden="true">
                No Poster
            </div>
        );
    }

    return (
        <img
            src={posterUrl}
            alt={title}
            className="admin-movie-thumb"
            onError={() => setFailed(true)}
        />
    );
}

function AdminMoviesPage() {
    const [movies, setMovies] = useState([]);
    const [searchInput, setSearchInput] = useState("");
    const [appliedSearch, setAppliedSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [genreFilter, setGenreFilter] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [statusMessage, setStatusMessage] = useState("");
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

    const loadMovies = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const list = await getMovies({
                includeInactive: true,
                search: appliedSearch,
                status: statusFilter,
                genre: genreFilter
            });
            setMovies(list);
        } catch (err) {
            const message =
                err?.response?.data?.message ||
                "Failed to load movies. Please check the backend connection.";
            setError(message);
        } finally {
            setLoading(false);
        }
    }, [appliedSearch, statusFilter, genreFilter]);

    useEffect(() => {
        loadMovies();
    }, [loadMovies]);

    const handleCreateMovie = async (payload) => {
        const created = await createMovie(payload);
        setStatusMessage(`Movie "${created?.title || payload.title}" created successfully.`);
        await loadMovies();
    };

    const availableGenres = useMemo(() => {
        const set = new Set();
        movies.forEach((movie) => {
            if (Array.isArray(movie.genre)) {
                movie.genre.forEach((item) => {
                    if (item) {
                        set.add(item);
                    }
                });
            }
        });
        if (genreFilter) {
            set.add(genreFilter);
        }
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [movies, genreFilter]);

    const summary = useMemo(() => {
        return movies.reduce(
            (acc, movie) => {
                acc.total += 1;
                if (movie.status === "now_showing") {
                    acc.nowShowing += 1;
                } else if (movie.status === "coming_soon") {
                    acc.comingSoon += 1;
                } else if (movie.status === "inactive") {
                    acc.inactive += 1;
                }
                return acc;
            },
            { total: 0, nowShowing: 0, comingSoon: 0, inactive: 0 }
        );
    }, [movies]);

    const handleSearchSubmit = (event) => {
        event.preventDefault();
        setAppliedSearch(searchInput.trim());
    };

    const handleResetFilters = () => {
        setSearchInput("");
        setAppliedSearch("");
        setStatusFilter("");
        setGenreFilter("");
    };

    const hasActiveFilters = Boolean(appliedSearch || statusFilter || genreFilter);

    const columns = useMemo(
        () => [
            {
                key: "title",
                label: "Movie",
                render: (movie) => (
                    <div className="admin-movie-cell">
                        <MoviePosterThumb posterUrl={movie.posterUrl} title={movie.title} />
                        <div>
                            <div className="admin-movie-name">{movie.title}</div>
                            <div className="admin-movie-lang">{movie.language}</div>
                        </div>
                    </div>
                )
            },
            {
                key: "genre",
                label: "Genres",
                render: (movie) => (
                    <div className="admin-movie-genres">
                        {(movie.genre || []).map((item) => (
                            <span key={item} className="admin-movie-genre-tag">
                                {item}
                            </span>
                        ))}
                    </div>
                )
            },
            {
                key: "duration",
                label: "Duration",
                render: (movie) => `${movie.duration} min`
            },
            {
                key: "releaseDate",
                label: "Release Date",
                render: (movie) => formatReleaseDate(movie.releaseDate)
            },
            {
                key: "status",
                label: "Status",
                render: (movie) => (
                    <span className={`admin-movie-status admin-movie-status-${movie.status}`}>
                        {STATUS_LABELS[movie.status] || movie.status}
                    </span>
                )
            }
        ],
        []
    );

    return (
        <section className="admin-movies-page" aria-labelledby="admin-movies-heading">
            <div className="admin-movies-header">
                <div>
                    <h1 id="admin-movies-heading" className="admin-movies-title">
                        Movie Management
                    </h1>
                    <p className="admin-movies-subtitle">
                        View, search, filter, and add CineGo movies across statuses.
                    </p>
                </div>
                <div className="admin-movies-header-actions">
                    <Button variant="secondary" onClick={loadMovies} disabled={loading}>
                        Refresh List
                    </Button>
                    <Button variant="primary" onClick={() => setIsCreateModalOpen(true)}>
                        + Add Movie
                    </Button>
                </div>
            </div>

            {statusMessage && (
                <div className="admin-movies-feedback admin-movies-feedback-success" role="status">
                    <span>{statusMessage}</span>
                    <Button variant="outline" onClick={() => setStatusMessage("")}>
                        Dismiss
                    </Button>
                </div>
            )}

            <div className="admin-movies-stats">
                <div className="admin-movies-stat-card">
                    <span className="admin-movies-stat-label">Matching Movies</span>
                    <span className="admin-movies-stat-value">{summary.total}</span>
                </div>
                <div className="admin-movies-stat-card">
                    <span className="admin-movies-stat-label">Now Showing</span>
                    <span className="admin-movies-stat-value">{summary.nowShowing}</span>
                </div>
                <div className="admin-movies-stat-card">
                    <span className="admin-movies-stat-label">Coming Soon</span>
                    <span className="admin-movies-stat-value">{summary.comingSoon}</span>
                </div>
                <div className="admin-movies-stat-card">
                    <span className="admin-movies-stat-label">Inactive</span>
                    <span className="admin-movies-stat-value">{summary.inactive}</span>
                </div>
            </div>

            <form className="admin-movies-filters" onSubmit={handleSearchSubmit}>
                <Input
                    label="Search Movies"
                    type="search"
                    placeholder="Search by title, description, or language..."
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                />

                <div className="admin-movies-select-group">
                    <label htmlFor="admin-movie-status-filter">Status</label>
                    <select
                        id="admin-movie-status-filter"
                        className="admin-movies-select"
                        value={statusFilter}
                        onChange={(event) => setStatusFilter(event.target.value)}
                    >
                        <option value="">All Statuses</option>
                        <option value="now_showing">Now Showing</option>
                        <option value="coming_soon">Coming Soon</option>
                        <option value="inactive">Inactive</option>
                    </select>
                </div>

                <div className="admin-movies-select-group">
                    <label htmlFor="admin-movie-genre-filter">Genre</label>
                    <select
                        id="admin-movie-genre-filter"
                        className="admin-movies-select"
                        value={genreFilter}
                        onChange={(event) => setGenreFilter(event.target.value)}
                    >
                        <option value="">All Genres</option>
                        {availableGenres.map((genre) => (
                            <option key={genre} value={genre}>
                                {genre}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="admin-movies-filter-actions">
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
                <div className="admin-movies-feedback" role="status" aria-live="polite">
                    Loading movies...
                </div>
            )}

            {!loading && error && (
                <div className="admin-movies-feedback admin-movies-feedback-error" role="alert">
                    <span>{error}</span>
                    <Button variant="secondary" onClick={loadMovies}>
                        Try Again
                    </Button>
                </div>
            )}

            {!loading && !error && <DataTable columns={columns} rows={movies} />}

            <MovieFormModal
                open={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                onSubmit={handleCreateMovie}
            />
        </section>
    );
}

export default AdminMoviesPage;