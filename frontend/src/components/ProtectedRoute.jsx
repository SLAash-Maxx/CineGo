import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { routeAccess } from "../modules/users/utils/routeAccess";

function ProtectedRoute({ role, children }) {
    const session = useAuth();
    const location = useLocation();
    const access = routeAccess(session, role);

    if (access === "loading") return <p role="status">Checking your session...</p>;

    if (access === "login") {
        return (
            <Navigate
                to="/login"
                replace
                state={{ from: location.pathname + location.search, fromState: location.state }}
            />
        );
    }

    if (access === "denied") {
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