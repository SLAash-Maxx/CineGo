import { useEffect, useState } from "react";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import Input from "../../../components/ui/Input";
import { deactivateUser, listUsers } from "../services/userService";
import UserFormModal from "./UserFormModal";
import "./AdminUsersPage.css";

const columns = [
    { key: "name", label: "Name" },
    { key: "email", label: "Email" },
    { key: "phone", label: "Phone", render: (user) => user.phone || "-" },
    { key: "role", label: "Role" },
    {
        key: "status",
        label: "Status",
        render: (user) => <span className={`admin-users-status-${user.status}`}>{user.status}</span>
    }
];

function AdminUsersPage() {
    const [query, setQuery] = useState({ q: "", role: "", status: "", page: 1 });
    const [result, setResult] = useState({ query: null, users: [], total: 0, pages: 1, error: "" });
    const [editing, setEditing] = useState(null);
    const [message, setMessage] = useState("");
    const loading = result.query !== query;

    useEffect(() => {
        let ignore = false;
        listUsers(query)
            .then((response) => {
                if (!ignore) setResult({ query, ...response.data.data, error: "" });
            })
            .catch((error) => {
                if (ignore) return;
                const text = error.response?.data?.message || "Could not load users.";
                setResult({ query, users: [], total: 0, pages: 1, error: text });
            });
        return () => { ignore = true; };
    }, [query]);

    const handleFilter = (event) => {
        const { name, value } = event.target;
        setQuery((current) => ({ ...current, [name]: value, page: 1 }));
    };

    const goToPage = (page) => setQuery((current) => ({ ...current, page }));

    const handleSaved = (text) => {
        setEditing(null);
        setMessage(text);
        setQuery((current) => ({ ...current }));
    };

    const handleDeactivate = async (user) => {
        if (!window.confirm(`Deactivate ${user.name}? They will no longer be able to log in.`)) return;
        try {
            await deactivateUser(user._id);
            handleSaved("User deactivated");
        } catch (error) {
            setMessage(error.response?.data?.message || "Could not deactivate the user.");
        }
    };

    const allColumns = [...columns, {
        key: "actions",
        label: "Actions",
        render: (user) => (
            <div className="admin-users-actions">
                <Button variant="outline" aria-label={`Edit ${user.name}`}
                    onClick={() => setEditing({ user })}>Edit</Button>
                {user.status === "active" && (
                    <Button variant="danger" aria-label={`Deactivate ${user.name}`}
                        onClick={() => handleDeactivate(user)}>Deactivate</Button>
                )}
            </div>
        )
    }];

    return (
        <section className="admin-users">
            <header>
                <h1>Users</h1>
                <p>Search and manage CineGo accounts.</p>
            </header>

            <div><Button onClick={() => setEditing({ user: null })}>Add user</Button></div>
            {message && <p role="status">{message}</p>}

            <div className="admin-users-filters">
                <Input label="Search" id="q" name="q" type="search" placeholder="Name or email"
                    value={query.q} onChange={handleFilter} />
                <select name="role" aria-label="Role" value={query.role} onChange={handleFilter}>
                    <option value="">All roles</option>
                    <option value="customer">Customer</option>
                    <option value="admin">Admin</option>
                </select>
                <select name="status" aria-label="Status" value={query.status} onChange={handleFilter}>
                    <option value="">All statuses</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                </select>
            </div>

            {loading && <p role="status">Loading users...</p>}

            {!loading && result.error && (
                <div role="alert">
                    <p className="admin-users-error">{result.error}</p>
                    <Button onClick={() => setQuery((current) => ({ ...current }))}>Retry</Button>
                </div>
            )}

            {!loading && !result.error && (
                result.users.length === 0 ? <p>No users found.</p> : (
                    <>
                        <DataTable columns={allColumns} rows={result.users} />
                        <nav className="admin-users-pages" aria-label="User pages">
                            <Button variant="outline" disabled={query.page <= 1}
                                onClick={() => goToPage(query.page - 1)}>Previous</Button>
                            <span>Page {query.page} of {result.pages} ({result.total} users)</span>
                            <Button variant="outline" disabled={query.page >= result.pages}
                                onClick={() => goToPage(query.page + 1)}>Next</Button>
                        </nav>
                    </>
                )
            )}

            {editing && (
                <UserFormModal user={editing.user} onClose={() => setEditing(null)} onSaved={handleSaved} />
            )}
        </section>
    );
}

export default AdminUsersPage;