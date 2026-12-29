import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Button from "../../../components/ui/Button";
import { getMovieById, getMovies } from "../services/movieService";
import {
    formatDuration,
    formatReleaseDate,
    getTitleInitials,
    getYouTubeEmbedUrl,
    isValidHttpUrl,
    MOVIE_STATUS_LABELS,
    pickRelatedMovies
} from "../utils/movieUtils";
import "./MovieDetailsPage.css";

function MovieDetailsSkeleton() {
    return (
        <div
            className="movie-details-card movie-details-skeleton"
            role="status"
            aria-busy="true"
            aria-label="Loading movie details"
        >
            <div className="movie-details-poster-wrap movie-details-shimmer" aria-hidden="true" />
            <div className="movie-details-info" aria-hidden="true">
                <div className="movie-details-sk-pill movie-details-shimmer" />
                <div className="movie-details-sk-title movie-details-shimmer" />
                <div className="movie-details-sk-genres">
                    <span className="movie-details-sk-chip movie-details-shimmer" />
                    <span className="movie-details-sk-chip movie-details-shimmer" />
                </div>
                <div className="movie-details-sk-meta movie-details-shimmer" />
                <div className="movie-details-sk-text movie-details-shimmer" />
                <div className="movie-details-sk-text movie-details-sk-text-short movie-details-shimmer" />
                <div className="movie-details-sk-actions">
                    <span className="movie-details-sk-btn movie-details-shimmer" />
                    <span className="movie-details-sk-btn movie-details-shimmer" />
                </div>
            </div>
        </div>
    );
}

function RelatedMovieCard({ movie }) {
    const [failedUrl, setFailedUrl] = useState("");
    const posterFailed = Boolean(movie.posterUrl && failedUrl === movie.posterUrl);

    return (
        <Link to={`/movies/${movie._id}`} className="related-movie-card">
            <div className="related-movie-poster-wrap">
                {movie.posterUrl && !posterFailed ? (
                    <img
                        src={movie.posterUrl}
                        alt={movie.title}
                        className="related-movie-poster"
                        loading="lazy"
                        onError={() => setFailedUrl(movie.posterUrl)}
                    />
                ) : (
                    <div className="related-movie-poster-fallback">
                        <span>{getTitleInitials(movie.title)}</span>
                    </div>
                )}
            </div>
            <div className="related-movie-body">
                <h3 className="related-movie-title">{movie.title}</h3>
                <div className="related-movie-meta">
                    <span>{movie.language}</span>
                    <span>•</span>
                    <span>{formatDuration(movie.duration)}</span>
                </div>
            </div>
        </Link>
    );
}

function MovieDetailsPage() {
    const { id } = useParams();
    const [movieState, setMovieState] = useState({
        id: null,
        data: null,
        error: "",
        loading: true
    });
    const [relatedState, setRelatedState] = useState({
        forMovieId: null,
        items: []
    });
    const [failedPosterUrl, setFailedPosterUrl] = useState("");
    const [refreshKey, setRefreshKey] = useState(0);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });

        if (!id) {
            return;
        }

        let cancelled = false;
        const controller = new AbortController();

        const fetchMovie = async () => {
            try {
                const data = await getMovieById(id, { signal: controller.signal });
                if (!cancelled) {
                    if (!data) {
                        setMovieState({
                            id,
                            data: null,
                            error: "Movie not found.",
                            loading: false
                        });
                    } else {
                        setMovieState({
                            id,
                            data,
                            error: "",
                            loading: false
                        });
                    }
                }
            } catch (err) {
                if (!cancelled && err?.code !== "ERR_CANCELED") {
                    const status = err?.response?.status;
                    const message =
                        status === 404 || status === 400
                            ? "This movie could not be found or is no longer available."
                            : err?.response?.data?.message ||
                              "Failed to load movie details. Please try again.";
                    setMovieState({
                        id,
                        data: null,
                        error: message,
                        loading: false
                    });
                }
            }
        };

        fetchMovie();

        return () => {
            cancelled = true;
            controller.abort();
        };
    }, [id, refreshKey]);

    const isCurrentId = movieState.id === id;
    const loading = Boolean(id) && (!isCurrentId || movieState.loading);
    const movie = isCurrentId ? movieState.data : null;
    const error = !id ? "Invalid movie ID." : isCurrentId ? movieState.error : "";

    useEffect(() => {
        if (!movie) {
            return;
        }

        let cancelled = false;
        const controller = new AbortController();

        const loadRelated = async () => {
            try {
                const list = await getMovies(
                    { status: "", genre: "", search: "" },
                    { signal: controller.signal }
                );
                if (!cancelled) {
                    setRelatedState({
                        forMovieId: movie._id,
                        items: pickRelatedMovies(movie, list, 4)
                    });
                }
            } catch (err) {
                if (!cancelled && err?.code !== "ERR_CANCELED") {
                    setRelatedState({ forMovieId: movie._id, items: [] });
                }
            }
        };

        loadRelated();

        return () => {
            cancelled = true;
            controller.abort();
        };
    }, [movie]);

    const handleRetry = () => {
        setMovieState({
            id,
            data: null,
            error: "",
            loading: true
        });
        setRefreshKey((prev) => prev + 1);
    };

    const relatedMovies =
        movie && relatedState.forMovieId === movie._id ? relatedState.items : [];
    const posterFailed = Boolean(movie?.posterUrl && failedPosterUrl === movie.posterUrl);
    const hasTrailerLink = isValidHttpUrl(movie?.trailerUrl);
    const youtubeEmbedUrl = getYouTubeEmbedUrl(movie?.trailerUrl);
    const isInactive = movie?.status === "inactive";
    const showBackdrop = Boolean(movie?.posterUrl && !posterFailed);

    return (
        <section className="movie-details-page" aria-labelledby="movie-details-heading">
            <div className="movie-details-shell">
                <div className="movie-details-topbar">
                    <Link to="/movies" className="movie-details-back">
                        ← Back to Movies
                    </Link>
                </div>

                {loading && <MovieDetailsSkeleton />}

                {!loading && error && (
                    <div className="movie-details-state movie-details-state-error" role="alert">
                        <span>{error}</span>
                        <div className="movie-details-state-actions">
                            <Button variant="secondary" onClick={handleRetry}>
                                Try Again
                            </Button>
                            <Link
                                to="/movies"
                                className="movie-details-action-link movie-details-action-secondary"
                            >
                                Browse All Movies
                            </Link>
                        </div>
                    </div>
                )}

                {!loading && !error && movie && (
                    <>
                        <article className="movie-details-card">
                            {showBackdrop && (
                                <div
                                    className="movie-details-backdrop"
                                    style={{ backgroundImage: `url("${movie.posterUrl}")` }}
                                    aria-hidden="true"
                                />
                            )}

                            <div className="movie-details-poster-wrap">
                                {movie.posterUrl && !posterFailed ? (
                                    <img
                                        src={movie.posterUrl}
                                        alt={movie.title}
                                        className="movie-details-poster"
                                        onError={() => setFailedPosterUrl(movie.posterUrl)}
                                    />
                                ) : (
                                    <div className="movie-details-poster-fallback">
                                        <span className="movie-details-poster-initials">
                                            {getTitleInitials(movie.title)}
                                        </span>
                                        <span>No Poster Available</span>
                                    </div>
                                )}
                            </div>

                            <div className="movie-details-info">
                                <div className="movie-details-status-row">
                                    <span
                                        className={`movie-details-status movie-details-status-${movie.status}`}
                                    >
                                        {MOVIE_STATUS_LABELS[movie.status] || movie.status}
                                    </span>
                                </div>

                                <h1 id="movie-details-heading" className="movie-details-title">
                                    {movie.title}
                                </h1>

                                {Array.isArray(movie.genre) && movie.genre.length > 0 && (
                                    <div className="movie-details-genres">
                                        {movie.genre.map((item) => (
                                            <span key={item} className="movie-details-genre-pill">
                                                {item}
                                            </span>
                                        ))}
                                    </div>
                                )}

                                <div className="movie-details-meta-grid">
                                    <div className="movie-details-meta-item">
                                        <span className="movie-details-meta-label">Language</span>
                                        <span className="movie-details-meta-value">
                                            {movie.language}
                                        </span>
                                    </div>
                                    <div className="movie-details-meta-item">
                                        <span className="movie-details-meta-label">Duration</span>
                                        <span className="movie-details-meta-value">
                                            {formatDuration(movie.duration)}
                                        </span>
                                    </div>
                                    <div className="movie-details-meta-item">
                                        <span className="movie-details-meta-label">Release Date</span>
                                        <span className="movie-details-meta-value">
                                            {formatReleaseDate(movie.releaseDate, {
                                                month: "long",
                                                fallback: "-"
                                            })}
                                        </span>
                                    </div>
                                </div>

                                <div>
                                    <h2 className="movie-details-section-heading">Synopsis</h2>
                                    <p className="movie-details-description">{movie.description}</p>
                                </div>

                                {isInactive ? (
                                    <div className="movie-details-inactive-note">
                                        This movie is currently inactive and unavailable for new
                                        bookings.
                                    </div>
                                ) : (
                                    <div className="movie-details-actions">
                                        <Link
                                            to={`/showtimes?movieId=${movie._id}`}
                                            className="movie-details-action-link movie-details-action-primary"
                                        >
                                            View Showtimes & Book
                                        </Link>

                                        {hasTrailerLink && (
                                            <a
                                                href={movie.trailerUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="movie-details-action-link movie-details-action-secondary"
                                            >
                                                Watch Trailer
                                            </a>
                                        )}
                                    </div>
                                )}
                            </div>
                        </article>

                        {youtubeEmbedUrl && (
                            <div className="movie-details-trailer-card">
                                <h2 className="movie-details-section-heading">Official Trailer</h2>
                                <div className="movie-details-trailer-frame-wrap">
                                    <iframe
                                        src={youtubeEmbedUrl}
                                        title={`${movie.title} trailer`}
                                        className="movie-details-trailer-frame"
                                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                        allowFullScreen
                                    />
                                </div>
                            </div>
                        )}

                        {relatedMovies.length > 0 && (
                            <div className="movie-details-related-section">
                                <div className="movie-details-related-header">
                                    <h2 className="movie-details-section-heading">
                                        More Movies You Might Like
                                    </h2>
                                    <Link to="/movies" className="movie-details-related-all">
                                        View All →
                                    </Link>
                                </div>
                                <div className="movie-details-related-grid">
                                    {relatedMovies.map((item) => (
                                        <RelatedMovieCard key={item._id} movie={item} />
                                    ))}
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </section>
    );
}

export default MovieDetailsPage;