export const MOVIE_STATUS_LABELS = {
    now_showing: "Now Showing",
    coming_soon: "Coming Soon",
    inactive: "Inactive"
};

export const CUSTOMER_STATUS_TABS = [
    { value: "", label: "All Movies" },
    { value: "now_showing", label: "Now Showing" },
    { value: "coming_soon", label: "Coming Soon" }
];

export const CUSTOMER_SORT_OPTIONS = [
    { value: "release_desc", label: "Newest Releases" },
    { value: "title_asc", label: "Title (A-Z)" },
    { value: "title_desc", label: "Title (Z-A)" },
    { value: "duration_asc", label: "Shortest Duration" },
    { value: "duration_desc", label: "Longest Duration" }
];

export const INITIAL_MOVIE_FORM_VALUES = {
    title: "",
    description: "",
    genreText: "",
    duration: "",
    language: "",
    releaseDate: "",
    posterUrl: "",
    trailerUrl: "",
    status: "coming_soon"
};

export const toDateInputValue = (value) => {
    if (!value) {
        return "";
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return "";
    }
    return parsed.toISOString().slice(0, 10);
};

export const formatReleaseDate = (value, { month = "short", fallback = "" } = {}) => {
    if (!value) {
        return fallback;
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return fallback;
    }
    return new Intl.DateTimeFormat("en-LK", {
        timeZone: "Asia/Colombo",
        year: "numeric",
        month,
        day: "numeric"
    }).format(parsed);
};

export const getTitleInitials = (title = "") => {
    if (typeof title !== "string") {
        return "CG";
    }
    return (
        title
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((word) => word[0]?.toUpperCase() || "")
            .join("") || "CG"
    );
};

export const isValidHttpUrl = (value, { allowEmpty = false } = {}) => {
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (!trimmed) {
        return allowEmpty;
    }
    try {
        const parsed = new URL(trimmed);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
};

export const isYouTubeUrl = (value) => {
    if (!isValidHttpUrl(value)) {
        return false;
    }
    try {
        const parsed = new URL(value.trim());
        const host = parsed.hostname.replace(/^www\./, "");
        return host === "youtu.be" || host === "youtube.com" || host === "m.youtube.com";
    } catch {
        return false;
    }
};

export const getYouTubeEmbedUrl = (value) => {
    if (!isValidHttpUrl(value)) {
        return null;
    }

    try {
        const parsed = new URL(value.trim());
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

export const parseGenres = (genreText = "") => {
    if (typeof genreText !== "string") {
        return [];
    }
    return Array.from(
        new Set(
            genreText
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean)
        )
    );
};

export const mapMovieToFormValues = (movie) => {
    if (!movie) {
        return { ...INITIAL_MOVIE_FORM_VALUES };
    }

    return {
        title: movie.title || "",
        description: movie.description || "",
        genreText: Array.isArray(movie.genre) ? movie.genre.join(", ") : "",
        duration:
            movie.duration !== undefined && movie.duration !== null
                ? String(movie.duration)
                : "",
        language: movie.language || "",
        releaseDate: toDateInputValue(movie.releaseDate),
        posterUrl: movie.posterUrl || "",
        trailerUrl: movie.trailerUrl || "",
        status: movie.status || "coming_soon"
    };
};

export const validateMovieForm = (values = {}) => {
    const fieldErrors = {};

    const title = (values.title || "").trim();
    if (!title) {
        fieldErrors.title = "Movie title is required";
    } else if (title.length > 200) {
        fieldErrors.title = "Movie title cannot exceed 200 characters";
    }

    const description = (values.description || "").trim();
    if (!description) {
        fieldErrors.description = "Movie description is required";
    } else if (description.length > 2000) {
        fieldErrors.description = "Movie description cannot exceed 2000 characters";
    }

    const genres = parseGenres(values.genreText || "");
    if (genres.length === 0) {
        fieldErrors.genreText = "Enter at least one genre (e.g., Action, Drama)";
    }

    const rawDuration = values.duration !== undefined && values.duration !== null
        ? String(values.duration).trim()
        : "";
    const parsedDuration = Number(rawDuration);
    if (!rawDuration) {
        fieldErrors.duration = "Duration is required";
    } else if (!Number.isInteger(parsedDuration) || parsedDuration < 1 || parsedDuration > 600) {
        fieldErrors.duration = "Duration must be a whole number between 1 and 600 minutes";
    }

    const language = (values.language || "").trim();
    if (!language) {
        fieldErrors.language = "Language is required";
    } else if (language.length > 100) {
        fieldErrors.language = "Language cannot exceed 100 characters";
    }

    if (!values.releaseDate) {
        fieldErrors.releaseDate = "Release date is required";
    }

    const posterUrl = (values.posterUrl || "").trim();
    if (posterUrl && !isValidHttpUrl(posterUrl)) {
        fieldErrors.posterUrl = "Poster URL must start with http:// or https://";
    }

    const trailerUrl = (values.trailerUrl || "").trim();
    if (trailerUrl && !isValidHttpUrl(trailerUrl)) {
        fieldErrors.trailerUrl = "Trailer URL must start with http:// or https://";
    }

    const payload = {
        title,
        description,
        genre: genres,
        duration: parsedDuration,
        language,
        releaseDate: values.releaseDate || "",
        posterUrl,
        trailerUrl,
        status: values.status || "coming_soon"
    };

    return { fieldErrors, payload };
};

export const extractUniqueGenres = (movies = [], existingGenres = []) => {
    const merged = new Set(existingGenres);
    if (Array.isArray(movies)) {
        movies.forEach((movie) => {
            if (Array.isArray(movie?.genre)) {
                movie.genre.forEach((item) => {
                    const trimmed = typeof item === "string" ? item.trim() : "";
                    if (trimmed) {
                        merged.add(trimmed);
                    }
                });
            }
        });
    }
    return Array.from(merged).sort((a, b) => a.localeCompare(b));
};

export const extractUniqueLanguages = (movies = [], existingLanguages = []) => {
    const merged = new Set(existingLanguages);
    if (Array.isArray(movies)) {
        movies.forEach((movie) => {
            const trimmed = typeof movie?.language === "string" ? movie.language.trim() : "";
            if (trimmed) {
                merged.add(trimmed);
            }
        });
    }
    return Array.from(merged).sort((a, b) => a.localeCompare(b));
};

const toTimestamp = (value) => {
    if (!value) {
        return 0;
    }
    const time = new Date(value).getTime();
    return Number.isNaN(time) ? 0 : time;
};

export const filterAndSortMovies = (
    movies = [],
    { language = "", sortBy = "release_desc" } = {}
) => {
    if (!Array.isArray(movies)) {
        return [];
    }

    const normalizedLanguage = language.trim().toLowerCase();
    const filtered = normalizedLanguage
        ? movies.filter(
              (movie) =>
                  (movie?.language || "").trim().toLowerCase() === normalizedLanguage
          )
        : movies;

    const sorted = [...filtered];
    sorted.sort((a, b) => {
        switch (sortBy) {
            case "title_asc":
                return (a?.title || "").localeCompare(b?.title || "");
            case "title_desc":
                return (b?.title || "").localeCompare(a?.title || "");
            case "duration_asc":
                return (Number(a?.duration) || 0) - (Number(b?.duration) || 0);
            case "duration_desc":
                return (Number(b?.duration) || 0) - (Number(a?.duration) || 0);
            case "release_desc":
            default:
                return toTimestamp(b?.releaseDate) - toTimestamp(a?.releaseDate);
        }
    });

    return sorted;
};

export const pickRelatedMovies = (currentMovie, allMovies, limit = 4) => {
    if (!currentMovie || !Array.isArray(allMovies)) {
        return [];
    }

    const currentGenres = new Set(
        (Array.isArray(currentMovie.genre) ? currentMovie.genre : []).map((g) =>
            g.toLowerCase()
        )
    );

    return allMovies
        .filter((item) => item && item._id !== currentMovie._id && item.status !== "inactive")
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
export const formatDuration = (minutes) => {
    const total = Number(minutes);
    if (!Number.isFinite(total) || total <= 0) {
        return "-";
    }
    const rounded = Math.round(total);
    const hours = Math.floor(rounded / 60);
    const mins = rounded % 60;
    if (hours === 0) {
        return `${mins}m`;
    }
    return `${hours}h ${String(mins).padStart(2, "0")}m`;
};