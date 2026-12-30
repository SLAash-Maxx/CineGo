import { useEffect, useState } from "react";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import Input from "../../../components/ui/Input";
import { listUsers } from "../services/userService";
import "./AdminUsersPage.css";

const columns = [
    { key: "name", label: "Name" },
    { key: "email", label: "Email" },
    { key: "phone", label: "Phone", render: (user) => user.phone || "-" },
    { key: "role", label: "Role", render: (user) => (user.role === "admin" ? "Admin" : "Customer") },
    {
        key: "status",
        label: "Status",
        render: (user) => (
            <span className={`user-status user-status-${user.status}`}>
                {user.status === "active" ? "Active" : "Inactive"}
            </span>
        )
    }
];

function AdminUsersPage() {
    const [search, setSearch] = useState("");
    const [query, setQuery] = useState({ q: "", role: "", status: "", page: 1 });
    const [result, setResult] = useState(null);

    useEffect(() => {
        let cancelled = false;
        listUsers(query)
            .then((res) => {
                if (!cancelled) setResult({ query, ...res.data.data });
            })
            .catch((error) => {
                const message = error.response?.data?.message || "Could not load users. Try again.";
                if (!cancelled) setResult({ query, error: message });
            });
        // A slower, older request must not overwrite a newer one
        return () => { cancelled = true; };
    }, [query]);

    // The result remembers which query it answers, so anything else is still loading
    const loading = result?.query !== query;

    const handleSearch = (event) => {
        event.preventDefault();
        setQuery((current) => ({ ...current, q: search.trim(), page: 1 }));
    };

    const handleFilter = (event) => {
        const { name, value } = event.target;
        setQuery((current) => ({ ...current, [name]: value, page: 1 }));
    };

    const goToPage = (page) => setQuery((current) => ({ ...current, page }));

    return (
        <section className="admin-users">
            <header>
                <h1>User management</h1>
                <p>Search customer and administrator accounts.</p>
            </header>

            <form className="admin-users-filters" onSubmit={handleSearch} role="search">
                <Input label="Search by name or email" type="search" maxLength={80}
                    value={search} onChange={(event) => setSearch(event.target.value)} />
                <label>
                    Role
                    <select name="role" value={query.role} onChange={handleFilter}>
                        <option value="">All roles</option>
                        <option value="customer">Customer</option>
                        <option value="admin">Admin</option>
                    </select>
                </label>
                <label>
                    Status
                    <select name="status" value={query.status} onChange={handleFilter}>
                        <option value="">All statuses</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                    </select>
                </label>
                <Button type="submit">Search</Button>
            </form>

            {loading && <p role="status">Loading users...</p>}

            {!loading && result.error && (
                <div role="alert" className="admin-users-error">
                    <p>{result.error}</p>
                    <Button variant="secondary" onClick={() => setQuery({ ...query })}>Retry</Button>
                </div>
            )}

            {!loading && !result.error && (
                <>
                    <p role="status">{result.total} {result.total === 1 ? "user" : "users"} found</p>
                    <DataTable columns={columns} rows={result.users} />
                    <nav className="admin-users-pages" aria-label="User list pages">
                        <Button variant="outline" disabled={result.page <= 1}
                            onClick={() => goToPage(result.page - 1)}>Previous</Button>
                        <span>Page {result.page} of {result.pages}</span>
                        <Button variant="outline" disabled={result.page >= result.pages}
                            onClick={() => goToPage(result.page + 1)}>Next</Button>
                    </nav>
                </>
            )}
        </section>
    );
}

export default AdminUsersPage;
