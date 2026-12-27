import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

// Usage as a layout route:  <Route element={<ProtectedRoute />}>...</Route>
// Admin only:               <Route element={<ProtectedRoute role="admin" />}>...</Route>
// This only improves the user experience. Every API still checks the token and role on the server.
function ProtectedRoute({ role, children }) {
    const { user, loading } = useAuth();
    const location = useLocation();

    if (loading) return <p role="status">Checking your session...</p>;

    if (!user) {
        
        return <Navigate to="/login" state={{ from: location.pathname }} replace />;
    }

    if (role && user.role !== role) {
        return (
            <section role="alert" style={{ maxWidth: 480, margin: "60px auto", textAlign: "center" }}>
                <h1>Access denied</h1>
                <p>You do not have permission to view this page.</p>
                <Link to="/">Back to home</Link>
            </section>
        );
    }

    return children ?? <Outlet />;
}

export default ProtectedRoute;