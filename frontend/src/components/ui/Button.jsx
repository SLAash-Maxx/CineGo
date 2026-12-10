import "./Button.css";

function Button({
    children,
    variant = "primary",
    type = "button",
    className = "",
    ...props
}) {
    return (
        <button
            type={type}
            className={`cg-button cg-button-${variant} ${className}`}
            {...props}
        >
            {children}
        </button>
    );
}

export default Button;