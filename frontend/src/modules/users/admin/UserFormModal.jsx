import { useState } from "react";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import { createUser, updateUser } from "../services/userService";

function UserFormModal({ user, onClose, onSaved }) {
    const [form, setForm] = useState({
        name: user?.name || "",
        email: user?.email || "",
        phone: user?.phone || "",
        password: "",
        role: user?.role || "customer",
        status: user?.status || "active"
    });
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    const handleChange = (event) => {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");
        if (!form.name.trim() || !form.email.trim()) return setError("Name and email are required");
        if (!user && form.password.length < 8) return setError("Password must be at least 8 characters");

        setSaving(true);
        try {
            const { password, ...details } = form;
            if (user) await updateUser(user._id, details);
            else await createUser({ ...details, password });
            onSaved(user ? "User updated" : "User created");
        } catch (failure) {
            setError(failure.response?.data?.message || "Could not save the user. Try again.");
            setSaving(false);
        }
    };

    return (
        <Modal open title={user ? "Edit user" : "Add user"} onClose={onClose}>
            <form className="admin-users-form" onSubmit={handleSubmit} noValidate>
                <Input label="Full name" name="name" value={form.name} onChange={handleChange} />
                <Input label="Email" name="email" type="email" value={form.email} onChange={handleChange} />
                <Input label="Phone" name="phone" type="tel" value={form.phone} onChange={handleChange} />
                {!user && (
                    <Input label="Password" name="password" type="password" autoComplete="new-password"
                        value={form.password} onChange={handleChange} />
                )}
                <label>
                    Role
                    <select name="role" value={form.role} onChange={handleChange}>
                        <option value="customer">Customer</option>
                        <option value="admin">Admin</option>
                    </select>
                </label>
                <label>
                    Status
                    <select name="status" value={form.status} onChange={handleChange}>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                    </select>
                </label>
                {error && <p role="alert" className="admin-users-error">{error}</p>}
                <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
            </form>
        </Modal>
    );
}

export default UserFormModal;