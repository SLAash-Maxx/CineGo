import { useEffect, useMemo, useState } from "react";
import DataTable from "../../../components/ui/DataTable";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import {
    createMovie,
    deactivateMovie,
    getMovies,
    updateMovie
} from "../services/movieService";
import {
    extractUniqueGenres,
    formatReleaseDate,
    MOVIE_STATUS_LABELS
} from "../utils/movieUtils";
import MovieFormModal from "./MovieFormModal";
import "./AdminMoviesPage.css";

function MoviePosterThumb({ posterUrl, title }) {
    const [failedUrl, setFailedUrl] = useState("");
    const failed = Boolean(posterUrl && failedUrl === posterUrl);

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
            onError={() => setFailedUrl(posterUrl)}
        />
    );
}

function AdminMoviesPage() {
    const [movies, setMovies] = useState([]);
    const [searchInput, setSearchInput] = useState("");
    const [appliedSearch, setAppliedSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [genreFilter, setGenreFilter] = useState("");
    const [refreshKey, setRefreshKey] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [statusMessage, setStatusMessage] = useState("");
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [editingMovie, setEditingMovie] = useState(null);
    const [deactivatingMovie, setDeactivatingMovie] = useState(null);
    const [deactivateLoading, setDeactivateLoading] = useState(false);
    const [deactivateError, setDeactivateError] = useState("");

    useEffect(() => {
        let cancelled = false;
        const controller = new AbortController();

        const fetchMovies = async () => {
            try {
                const list = await getMovies(
                    {
                        includeInactive: true,
                        search: appliedSearch,
                        status: statusFilter,
                        genre: genreFilter
                    },
                    { signal: controller.signal }
                );
                if (!cancelled) {
                    setMovies(list);
                    setError("");
                    setLoading(false);
                }
            } catch (err) {
                if (!cancelled && err?.code !== "ERR_CANCELED") {
                    const message =
                        err?.response?.data?.message ||
                        "Failed to load movies. Please check the backend connection.";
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
    }, [appliedSearch, statusFilter, genreFilter, refreshKey]);

    const triggerRefresh = () => {
        setLoading(true);
        setError("");
        setRefreshKey((prev) => prev + 1);
    };

    const handleCreateMovie = async (payload) => {
        const created = await createMovie(payload);
        setStatusMessage(`Movie "${created?.title || payload.title}" created successfully.`);
        triggerRefresh();
    };

    const handleUpdateMovie = async (payload) => {
        if (!editingMovie?._id) {
            return;
        }
        const updated = await updateMovie(editingMovie._id, payload);
        setStatusMessage(`Movie "${updated?.title || payload.title}" updated successfully.`);
        triggerRefresh();
    };

    const openDeactivateDialog = (movie) => {
        setDeactivateError("");
        setDeactivatingMovie(movie);
    };

    const closeDeactivateDialog = () => {
        if (deactivateLoading) {
            return;
        }
        setDeactivateError("");
        setDeactivatingMovie(null);
    };

    const handleConfirmDeactivate = async () => {
        if (!deactivatingMovie?._id) {
            return;
        }

        setDeactivateLoading(true);
        setDeactivateError("");
        try {
            const result = await deactivateMovie(deactivatingMovie._id);
            setStatusMessage(
                `${result.message} ("${deactivatingMovie.title}")`
            );
            setDeactivatingMovie(null);
            triggerRefresh();
        } catch (err) {
            const message =
                err?.response?.data?.message ||
                "Failed to deactivate movie. Please verify your admin session and try again.";
            setDeactivateError(message);
        } finally {
            setDeactivateLoading(false);
        }
    };

    const availableGenres = useMemo(
        () => extractUniqueGenres(movies, genreFilter ? [genreFilter] : []),
        [movies, genreFilter]
    );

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
        const trimmed = searchInput.trim();
        if (trimmed !== appliedSearch) {
            setLoading(true);
            setError("");
            setAppliedSearch(trimmed);
        }
    };

    const handleStatusFilterChange = (event) => {
        const nextStatus = event.target.value;
        if (nextStatus !== statusFilter) {
            setLoading(true);
            setError("");
            setStatusFilter(nextStatus);
        }
    };

    const handleGenreFilterChange = (event) => {
        const nextGenre = event.target.value;
        if (nextGenre !== genreFilter) {
            setLoading(true);
            setError("");
            setGenreFilter(nextGenre);
        }
    };

    const handleResetFilters = () => {
        const willRefetch = Boolean(appliedSearch || statusFilter || genreFilter);
        setSearchInput("");
        setAppliedSearch("");
        setStatusFilter("");
        setGenreFilter("");
        if (willRefetch) {
            setLoading(true);
            setError("");
        }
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
                render: (movie) =>
                    formatReleaseDate(movie.releaseDate, { month: "short", fallback: "-" })
            },
            {
                key: "status",
                label: "Status",
                render: (movie) => (
                    <span className={`admin-movie-status admin-movie-status-${movie.status}`}>
                        {MOVIE_STATUS_LABELS[movie.status] || movie.status}
                    </span>
                )
            },
            {
                key: "actions",
                label: "Actions",
                render: (movie) => (
                    <div className="admin-movie-actions">
                        <Button
                            variant="outline"
                            className="admin-movie-action-btn"
                            onClick={() => setEditingMovie(movie)}
                        >
                            Edit
                        </Button>
                        <Button
                            variant="outline"
                            className="admin-movie-action-btn admin-movie-deactivate-btn"
                            onClick={() => openDeactivateDialog(movie)}
                            disabled={movie.status === "inactive"}
                        >
                            {movie.status === "inactive" ? "Inactive" : "Deactivate"}
                        </Button>
                    </div>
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
                        Create, update, filter, and safely deactivate CineGo movies.
                    </p>
                </div>
                <div className="admin-movies-header-actions">
                    <Button variant="secondary" onClick={triggerRefresh} disabled={loading}>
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
                        onChange={handleStatusFilterChange}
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
                        onChange={handleGenreFilterChange}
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
                    <Button variant="secondary" onClick={triggerRefresh}>
                        Try Again
                    </Button>
                </div>
            )}

            {!loading && !error && <DataTable columns={columns} rows={movies} />}

            <MovieFormModal
                open={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                onSubmit={handleCreateMovie}
                modalTitle="Add New Movie"
                submitLabel="Create Movie"
            />

            <MovieFormModal
                open={Boolean(editingMovie)}
                onClose={() => setEditingMovie(null)}
                onSubmit={handleUpdateMovie}
                initialMovie={editingMovie}
                modalTitle="Edit Movie"
                submitLabel="Save Changes"
            />

            <Modal
                open={Boolean(deactivatingMovie)}
                title="Deactivate Movie"
                onClose={closeDeactivateDialog}
            >
                <div className="deactivate-modal-content">
                    {deactivateError && (
                        <div className="deactivate-modal-error" role="alert">
                            {deactivateError}
                        </div>
                    )}

                    <p className="deactivate-modal-text">
                        Are you sure you want to deactivate{" "}
                        <strong>{deactivatingMovie?.title}</strong>?
                    </p>

                    <p className="deactivate-modal-note">
                        This will mark the movie as inactive and hide it from customers
                        without deleting existing showtimes or booking history.
                    </p>

                    <div className="deactivate-modal-actions">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={closeDeactivateDialog}
                            disabled={deactivateLoading}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="primary"
                            onClick={handleConfirmDeactivate}
                            disabled={deactivateLoading}
                        >
                            {deactivateLoading ? "Deactivating..." : "Confirm Deactivate"}
                        </Button>
                    </div>
                </div>
            </Modal>
        </section>
    );
}

export default AdminMoviesPage;