import { NavLink, Outlet } from "react-router-dom";
import { Film } from "lucide-react";
import "./CustomerLayout.css";
import { useAuth } from "../hooks/useAuth";

function CustomerLayout() {
    const { user, logout } = useAuth();
    return (
        <div className="customer-layout">

            <header className="customer-header">

                <NavLink to="/" className="customer-brand">
                    <Film size={28} />
                    <span>CineGo</span>
                </NavLink>

                <nav className="customer-nav">
                    <NavLink to="/" end>Home</NavLink>
                    <NavLink to="/movies">Movies</NavLink>
                    <NavLink to="/cinemas">Cinemas</NavLink>
                    <NavLink to="/showtimes">Showtimes</NavLink>
                    <NavLink to="/my-bookings">
                        My Bookings
                    </NavLink>
                    {user && <NavLink to="/profile">Profile</NavLink>}
                </nav>

                                {user ? (
                    <button type="button" className="login-button" onClick={logout}>
                        Logout ({user.name})
                    </button>
                ) : (
                    <NavLink to="/login" className="login-button">
                        Login
                    </NavLink>
                )}

            </header>

            <main className="customer-content">
                <Outlet />
            </main>

            <footer className="customer-footer">
                <p>© CineGo | Cinema Booking System</p>
            </footer>

        </div>
    );
}

export default CustomerLayout;