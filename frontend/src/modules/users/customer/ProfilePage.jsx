import { useState } from "react";
import { Navigate } from "react-router-dom";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import { useAuth } from "../../../hooks/useAuth";
import { updateProfile } from "../services/authService";
import { validateProfile } from "./validateProfile";
import "./RegisterPage.css"; 
import "./ProfilePage.css";

function ProfileForm({ user }) {
    const { updateUser } = useAuth();
    const [form, setForm] = useState({ name: user.name, phone: user.phone || "" });
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState({ type: "", text: "" });
    const [saving, setSaving] = useState(false);

    const handleChange = (event) => {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
        setMessage({ type: "", text: "" });
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        const found = validateProfile(form);
        setErrors(found);
        if (Object.keys(found).length > 0) return;

        setSaving(true);
        try {
            const res = await updateProfile({ name: form.name.trim(), phone: form.phone.trim() });
            updateUser(res.data.data.user);
            setMessage({ type: "success", text: "Profile updated" });
        } catch (error) {
            setMessage({
                type: "error",
                text: error.response?.data?.message || "Could not save your profile. Try again."
            });
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="register-card">
            <h1>My profile</h1>

            <form onSubmit={handleSubmit} noValidate>
                <Input label="Email" name="email" value={user.email} disabled readOnly />
                <Input label="Full name" name="name" autoComplete="name"
                    value={form.name} onChange={handleChange} error={errors.name} />
                <Input label="Phone" name="phone" type="tel" autoComplete="tel"
                    value={form.phone} onChange={handleChange} error={errors.phone} />

                {message.type === "success" && <p role="status" className="profile-success">{message.text}</p>}
                {message.type === "error" && <p role="alert" className="register-error">{message.text}</p>}

                <Button type="submit" disabled={saving}>
                    {saving ? "Saving..." : "Save changes"}
                </Button>
            </form>
        </section>
    );
}

function ProfilePage() {
    const { user, loading } = useAuth();

    if (loading) return <p role="status">Loading your profile...</p>;
    if (!user) return <Navigate to="/login" state={{ from: "/profile" }} replace />;

    return <ProfileForm user={user} />;
}

export default ProfilePage;