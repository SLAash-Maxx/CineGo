import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Button from "../../../components/ui/Button";
import { getMovieById, getMovies } from "../services/movieService";
import "./MovieDetailsPage.css";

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
        month: "long",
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

const getYouTubeEmbedUrl = (value) => {
    if (!isSafeExternalUrl(value)) {
        return null;
    }

    try {
        const parsed = new URL(value);
        const host = parsed.hostname.replace(/^www\./, "");
        let videoId = "";

        if (host === "youtu.be") {
            videoId = parsed.pathname.slice(1).split("/")[0];
        } else if (host === "youtube.com" || host === "m.youtube.com") {
            if (parsed.pathname === "/watch") {
                videoId = parsed.searchParams.get("v") || "";
            } else if (parsed.pathname.startsWith("/embed/")) {
                videoId = parsed.pathname.split("/embed/")[1]?.split("/")[0] || "";
            } else if (parsed.pathname.startsWith("/shorts/")) {
                videoId = parsed.pathname.split("/shorts/")[1]?.split("/")[0] || "";
            }
        }

        if (/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
            return `https://www.youtube.com/embed/${videoId}`;
        }

        return null;
    } catch {
        return null;
    }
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

const pickRelatedMovies = (currentMovie, allMovies, limit = 4) => {
    if (!currentMovie || !Array.isArray(allMovies)) {
        return [];
    }

    const currentGenres = new Set(
        (Array.isArray(currentMovie.genre) ? currentMovie.genre : []).map((g) =>
            g.toLowerCase()
        )
    );

    return allMovies
        .filter((item) => item._id !== currentMovie._id && item.status !== "inactive")
        .map((item) => {
            const itemGenres = Array.isArray(item.genre) ? item.genre : [];
            const genreOverlap = itemGenres.reduce(
                (count, g) => count + (currentGenres.has(g.toLowerCase()) ? 1 : 0),
                0
            );
            const statusBonus = item.status === currentMovie.status ? 1 : 0;
            return { item, score: genreOverlap * 2 + statusBonus };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((entry) => entry.item);
};

function RelatedMovieCard({ movie }) {
    const [posterFailed, setPosterFailed] = useState(false);

    return (
        <Link to={`/movies/${movie._id}`} className="related-movie-card">
            <div className="related-movie-poster-wrap">
                {movie.posterUrl && !posterFailed ? (
                    <img
                        src={movie.posterUrl}
                        alt={movie.title}
                        className="related-movie-poster"
                        loading="lazy"
                        onError={() => setPosterFailed(true)}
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
                    <span>{movie.duration} min</span>
                </div>
            </div>
        </Link>
    );
}

function MovieDetailsPage() {
    const { id } = useParams();
    const [movie, setMovie] = useState(null);
    const [relatedMovies, setRelatedMovies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [posterFailed, setPosterFailed] = useState(false);

    const loadMovie = useCallback(async () => {
        if (!id) {
            setError("Invalid movie ID.");
            setLoading(false);
            return;
        }

        setLoading(true);
        setError("");
        setPosterFailed(false);

        try {
            const data = await getMovieById(id);
            if (!data) {
                setError("Movie not found.");
                setMovie(null);
            } else {
                setMovie(data);
            }
        } catch (err) {
            const status = err?.response?.status;
            if (status === 404 || status === 400) {
                setError("This movie could not be found or is no longer available.");
            } else {
                setError(
                    err?.response?.data?.message ||
                    "Failed to load movie details. Please try again."
                );
            }
            setMovie(null);
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });
        loadMovie();
    }, [loadMovie]);

    useEffect(() => {
        if (!movie) {
            setRelatedMovies([]);
            return;
        }

        let cancelled = false;

        const loadRelated = async () => {
            try {
                const list = await getMovies({ status: "", genre: "", search: "" });
                if (!cancelled) {
                    setRelatedMovies(pickRelatedMovies(movie, list, 4));
                }
            } catch {
                if (!cancelled) {
                    setRelatedMovies([]);
                }
            }
        };

        loadRelated();

        return () => {
            cancelled = true;
        };
    }, [movie]);

    const hasTrailerLink = isSafeExternalUrl(movie?.trailerUrl);
    const youtubeEmbedUrl = getYouTubeEmbedUrl(movie?.trailerUrl);
    const isInactive = movie?.status === "inactive";

    return (
        <section className="movie-details-page" aria-labelledby="movie-details-heading">
            <div className="movie-details-topbar">
                <Link to="/movies" className="movie-details-back">
                    ← Back to Movies
                </Link>
            </div>

            {loading && (
                <div className="movie-details-state" role="status" aria-live="polite">
                    Loading movie details...
                </div>
            )}

            {!loading && error && (
                <div className="movie-details-state movie-details-state-error" role="alert">
                    <span>{error}</span>
                    <div className="movie-details-state-actions">
                        <Button variant="secondary" onClick={loadMovie}>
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
                        <div className="movie-details-poster-wrap">
                            {movie.posterUrl && !posterFailed ? (
                                <img
                                    src={movie.posterUrl}
                                    alt={movie.title}
                                    className="movie-details-poster"
                                    onError={() => setPosterFailed(true)}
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
                                    {STATUS_LABELS[movie.status] || movie.status}
                                </span>
                            </div>

                            <h1 id="movie-details-heading" className="movie-details-title">
                                {movie.title}
                            </h1>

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
                                        {movie.duration} minutes
                                    </span>
                                </div>
                                <div className="movie-details-meta-item">
                                    <span className="movie-details-meta-label">Release Date</span>
                                    <span className="movie-details-meta-value">
                                        {formatReleaseDate(movie.releaseDate)}
                                    </span>
                                </div>
                            </div>

                            {Array.isArray(movie.genre) && movie.genre.length > 0 && (
                                <div className="movie-details-genres">
                                    {movie.genre.map((item) => (
                                        <span key={item} className="movie-details-genre-pill">
                                            {item}
                                        </span>
                                    ))}
                                </div>
                            )}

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
        </section>
    );
}

export default MovieDetailsPage;