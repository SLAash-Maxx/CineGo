import { useId } from "react";
import "./Input.css";

function Input({
    label,
    error,
    id,
    className = "",
    ...props
}) {
    const generatedId = useId();
    const inputId = id || generatedId;

    return (
        <div className="cg-input-group">
            {label && (
                <label htmlFor={inputId}>
                    {label}
                </label>
            )}

            <input
                {...props}
                id={inputId}
                className={`cg-input ${className}`}
                aria-invalid={Boolean(error)}
                aria-describedby={
                    error ? `${inputId}-error` : undefined
                }
            />

            {error && (
                <span
                    id={`${inputId}-error`}
                    className="cg-input-error"
                >
                    {error}
                </span>
            )}
        </div>
    );
}

export default Input;