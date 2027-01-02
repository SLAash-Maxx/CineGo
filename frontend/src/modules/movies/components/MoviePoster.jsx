import { useState } from "react";
import { getTitleInitials } from "../utils/movieUtils";

function MoviePoster({
    src,
    title,
    imgClassName,
    fallbackClassName,
    initialsClassName,
    fallbackText = "",
    loading = "lazy",
    onImageError
}) {
    const [failedSrc, setFailedSrc] = useState("");
    const hasFailed = Boolean(src && failedSrc === src);

    if (src && !hasFailed) {
        return (
            <img
                src={src}
                alt={title}
                className={imgClassName}
                loading={loading}
                onError={() => {
                    setFailedSrc(src);
                    if (typeof onImageError === "function") {
                        onImageError(src);
                    }
                }}
            />
        );
    }

    return (
        <div className={fallbackClassName}>
            <span className={initialsClassName}>{getTitleInitials(title)}</span>
            {fallbackText && <span>{fallbackText}</span>}
        </div>
    );
}

export default MoviePoster;