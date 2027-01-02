import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import { useAuth } from "../../../hooks/useAuth";
import { loginUser } from "../services/authService";
import "./RegisterPage.css"; 

function LoginPage() {
    const [form, setForm] = useState({ email: "", password: "" });
    const [errors, setErrors] = useState({});
    const [serverMessage, setServerMessage] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const handleChange = (event) => {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setServerMessage("");

        const found = {};
        if (!form.email.trim()) found.email = "Email is required";
        if (!form.password) found.password = "Password is required";
        setErrors(found);
        if (Object.keys(found).length > 0) return;

        setSubmitting(true);
        try {
            const res = await loginUser({ email: form.email.trim(), password: form.password });
            const { token, user } = res.data.data;
            login(token, user);
            // Return to the page the user was trying to open, else go home
            const destination = location.state?.from || (user.role === "admin" ? "/admin" : "/");
            navigate(destination, { replace: true, state: location.state?.fromState });
        } catch (error) {
            const status = error.response?.status;
            if (status === 401) setServerMessage("Invalid email or password");
            else if (status === 429) setServerMessage("Too many attempts. Try again in a few minutes.");
            else setServerMessage(error.response?.data?.message || "Could not reach the server. Try again.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <section className="register-card">
            <h1>Log in</h1>

            <form onSubmit={handleSubmit} noValidate>
                <Input label="Email" name="email" type="email" autoComplete="email"
                    value={form.email} onChange={handleChange} error={errors.email} />
                <Input label="Password" name="password" type="password" autoComplete="current-password"
                    value={form.password} onChange={handleChange} error={errors.password} />

                {serverMessage && <p role="alert" className="register-error">{serverMessage}</p>}

                <Button type="submit" disabled={submitting}>
                    {submitting ? "Logging in..." : "Log in"}
                </Button>
            </form>

            <p className="register-footer">
                New to CineGo? <Link to="/register" className="register-link">Create an account</Link>
            </p>
        </section>
    );
}

export default LoginPage;