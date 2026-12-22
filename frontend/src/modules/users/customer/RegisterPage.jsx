import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import { registerUser } from "../services/authService";
import { validateRegistration } from "./validateRegistration";
import "./RegisterPage.css";

const emptyForm = { name: "", email: "", phone: "", password: "", confirmPassword: "" };

function RegisterPage() {
    const [form, setForm] = useState(emptyForm);
    const [errors, setErrors] = useState({});
    const [serverMessage, setServerMessage] = useState("");
    const [success, setSuccess] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const handleChange = (event) => {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setServerMessage("");

        const found = validateRegistration(form);
        setErrors(found);
        if (Object.keys(found).length > 0) return;

        setSubmitting(true);
        try {
            await registerUser({
                name: form.name.trim(),
                email: form.email.trim(),
                phone: form.phone.trim(),
                password: form.password
            });
            setForm(emptyForm);
            setSuccess(true);
        } catch (error) {
            const status = error.response?.status;
            if (status === 409) setErrors({ email: "This email is already registered" });
            else setServerMessage(error.response?.data?.message || "Could not reach the server. Try again.");
        } finally {
            setSubmitting(false);
        }
    };

    if (success) {
        return (
            <section className="register-card">
                <h1>Account created</h1>
                <p role="status">Your account is ready. You can now log in.</p>
                <Link to="/login" className="register-link">Go to login</Link>
            </section>
        );
    }

    return (
        <section className="register-card">
            <h1>Create account</h1>

            <form onSubmit={handleSubmit} noValidate>
                <Input label="Full name" name="name" autoComplete="name"
                    value={form.name} onChange={handleChange} error={errors.name} />
                <Input label="Email" name="email" type="email" autoComplete="email"
                    value={form.email} onChange={handleChange} error={errors.email} />
                <Input label="Phone (optional)" name="phone" type="tel" autoComplete="tel"
                    value={form.phone} onChange={handleChange} error={errors.phone} />
                <Input label="Password" name="password" type="password" autoComplete="new-password"
                    value={form.password} onChange={handleChange} error={errors.password} />
                <Input label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password"
                    value={form.confirmPassword} onChange={handleChange} error={errors.confirmPassword} />

                {serverMessage && <p role="alert" className="register-error">{serverMessage}</p>}

                <Button type="submit" disabled={submitting}>
                    {submitting ? "Creating account..." : "Register"}
                </Button>
            </form>

            <p className="register-footer">
                Already have an account? <Link to="/login" className="register-link">Log in</Link>
            </p>
        </section>
    );
}

export default RegisterPage;