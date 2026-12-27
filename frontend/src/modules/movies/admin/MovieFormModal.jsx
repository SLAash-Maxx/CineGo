import { useEffect, useState } from "react";
import Modal from "../../../components/ui/Modal";
import Input from "../../../components/ui/Input";
import Button from "../../../components/ui/Button";
import {
    INITIAL_MOVIE_FORM_VALUES,
    isValidHttpUrl,
    isYouTubeUrl,
    mapMovieToFormValues,
    parseGenres,
    validateMovieForm
} from "../utils/movieUtils";
import "./MovieFormModal.css";

function MovieFormModal({
    open,
    onClose,
    onSubmit,
    initialMovie = null,
    modalTitle = "Add New Movie",
    submitLabel = "Create Movie"
}) {
    const [values, setValues] = useState(INITIAL_MOVIE_FORM_VALUES);
    const [fieldErrors, setFieldErrors] = useState({});
    const [serverError, setServerError] = useState("");
    const [serverErrorList, setServerErrorList] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const [posterPreviewFailed, setPosterPreviewFailed] = useState(false);

    useEffect(() => {
        if (open) {
            setValues(mapMovieToFormValues(initialMovie));
            setFieldErrors({});
            setServerError("");
            setServerErrorList([]);
            setPosterPreviewFailed(false);
        }
    }, [open, initialMovie]);

    const handleChange = (field) => (event) => {
        const nextValue = event.target.value;
        setValues((prev) => ({ ...prev, [field]: nextValue }));

        if (field === "posterUrl") {
            setPosterPreviewFailed(false);
        }

        if (fieldErrors[field]) {
            setFieldErrors((prev) => {
                const updated = { ...prev };
                delete updated[field];
                return updated;
            });
        }
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setServerError("");
        setServerErrorList([]);

        const { fieldErrors: validationErrors, payload } = validateMovieForm(values);
        if (Object.keys(validationErrors).length > 0) {
            setFieldErrors(validationErrors);
            return;
        }

        setSubmitting(true);
        try {
            await onSubmit(payload);
            onClose();
        } catch (err) {
            const responseData = err?.response?.data;
            setServerError(
                responseData?.message ||
                "Failed to save movie. Please verify your admin session and try again."
            );
            setServerErrorList(Array.isArray(responseData?.errors) ? responseData.errors : []);
        } finally {
            setSubmitting(false);
        }
    };

    const parsedGenres = parseGenres(values.genreText);
    const trimmedPosterUrl = values.posterUrl.trim();
    const hasValidPosterUrl = isValidHttpUrl(trimmedPosterUrl);
    const showPosterPreview = hasValidPosterUrl && !posterPreviewFailed;

    const trimmedTrailerUrl = values.trailerUrl.trim();
    const hasValidTrailerUrl = isValidHttpUrl(trimmedTrailerUrl);
    const hasYouTubeTrailer = isYouTubeUrl(trimmedTrailerUrl);

    return (
        <Modal open={open} title={modalTitle} onClose={submitting ? () => {} : onClose}>
            <form className="movie-form" onSubmit={handleSubmit} noValidate>
                {serverError && (
                    <div className="movie-form-alert" role="alert">
                        <div>{serverError}</div>
                        {serverErrorList.length > 0 && (
                            <ul>
                                {serverErrorList.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}

                <Input
                    label="Movie Title"
                    type="text"
                    placeholder="e.g., Colombo Nights"
                    value={values.title}
                    onChange={handleChange("title")}
                    error={fieldErrors.title}
                    maxLength={200}
                    required
                />

                <div className="movie-form-field">
                    <div className="movie-form-label-row">
                        <label htmlFor="movie-description">Description</label>
                        <span className="movie-form-char-count">
                            {values.description.length} / 2000
                        </span>
                    </div>
                    <textarea
                        id="movie-description"
                        className="movie-form-textarea"
                        placeholder="Brief synopsis of the movie..."
                        value={values.description}
                        onChange={handleChange("description")}
                        maxLength={2000}
                        aria-invalid={Boolean(fieldErrors.description)}
                    />
                    {fieldErrors.description && (
                        <span className="movie-form-error">{fieldErrors.description}</span>
                    )}
                </div>

                <div className="movie-form-grid">
                    <Input
                        label="Genres"
                        type="text"
                        placeholder="Action, Thriller, Drama"
                        value={values.genreText}
                        onChange={handleChange("genreText")}
                        error={fieldErrors.genreText}
                        required
                    />

                    <Input
                        label="Language"
                        type="text"
                        placeholder="e.g., Sinhala, English"
                        value={values.language}
                        onChange={handleChange("language")}
                        error={fieldErrors.language}
                        maxLength={100}
                        required
                    />
                </div>

                {parsedGenres.length > 0 && (
                    <div className="movie-form-genre-chips" aria-label="Parsed genre tags">
                        {parsedGenres.map((genre) => (
                            <span key={genre} className="movie-form-genre-chip">
                                {genre}
                            </span>
                        ))}
                    </div>
                )}

                <div className="movie-form-grid">
                    <Input
                        label="Duration (minutes)"
                        type="number"
                        min={1}
                        max={600}
                        step={1}
                        placeholder="128"
                        value={values.duration}
                        onChange={handleChange("duration")}
                        error={fieldErrors.duration}
                        required
                    />

                    <Input
                        label="Release Date"
                        type="date"
                        value={values.releaseDate}
                        onChange={handleChange("releaseDate")}
                        error={fieldErrors.releaseDate}
                        required
                    />
                </div>

                <div className="movie-form-field">
                    <label htmlFor="movie-status">Status</label>
                    <select
                        id="movie-status"
                        className="movie-form-select"
                        value={values.status}
                        onChange={handleChange("status")}
                    >
                        <option value="coming_soon">Coming Soon</option>
                        <option value="now_showing">Now Showing</option>
                        <option value="inactive">Inactive</option>
                    </select>
                </div>

                <div className="movie-form-grid">
                    <Input
                        label="Poster URL (optional)"
                        type="url"
                        placeholder="https://example.com/poster.jpg"
                        value={values.posterUrl}
                        onChange={handleChange("posterUrl")}
                        error={fieldErrors.posterUrl}
                    />

                    <Input
                        label="Trailer URL (optional)"
                        type="url"
                        placeholder="https://youtube.com/watch?v=..."
                        value={values.trailerUrl}
                        onChange={handleChange("trailerUrl")}
                        error={fieldErrors.trailerUrl}
                    />
                </div>

                {showPosterPreview && (
                    <div className="movie-form-preview">
                        <img
                            src={trimmedPosterUrl}
                            alt="Poster preview"
                            onError={() => setPosterPreviewFailed(true)}
                        />
                        <span className="movie-form-preview-text">
                            Poster preview loaded successfully.
                        </span>
                    </div>
                )}

                {hasValidPosterUrl && posterPreviewFailed && (
                    <div className="movie-form-preview-error" role="status">
                        Could not load an image from this Poster URL. Please double-check the link.
                    </div>
                )}

                {hasValidTrailerUrl && (
                    <div className="movie-form-trailer-check">
                        <span>
                            {hasYouTubeTrailer
                                ? "YouTube trailer detected (will embed on Movie Details page)."
                                : "External trailer URL detected."}
                        </span>
                        <a
                            href={trimmedTrailerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="movie-form-trailer-link"
                        >
                            Test Link
                        </a>
                    </div>
                )}

                <span className="movie-form-hint">
                    Separate multiple genres with commas.
                </span>

                <div className="movie-form-actions">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onClose}
                        disabled={submitting}
                    >
                        Cancel
                    </Button>
                    <Button type="submit" variant="primary" disabled={submitting}>
                        {submitting ? "Saving..." : submitLabel}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

export default MovieFormModal;