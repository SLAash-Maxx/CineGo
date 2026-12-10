function Placeholder({ title, description }) {
    return (
        <section>
            <h1>{title}</h1>

            <div
                style={{
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: "12px",
                    padding: "40px",
                    textAlign: "center",
                    marginTop: "20px"
                }}
            >
                <h2>{title} Module</h2>

                <p style={{ color: "var(--text-secondary)" }}>
                    {description}
                </p>

                <p>Development Pending</p>
            </div>
        </section>
    );
}

export default Placeholder;