
import { useState, useEffect } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

import {
    LayoutDashboard,
    Users,
    Film,
    Building2,
    CalendarClock,
    Armchair,
    Ticket,
    QrCode,
    Menu,
    X
} from "lucide-react";

import "./AdminLayout.css";

const menuItems = [
    { name: "Dashboard", path: "/admin", icon: LayoutDashboard },
    { name: "Users", path: "/admin/users", icon: Users },
    { name: "Movies", path: "/admin/movies", icon: Film },
    { name: "Cinemas & Halls", path: "/admin/cinemas", icon: Building2 },
    { name: "Showtimes", path: "/admin/showtimes", icon: CalendarClock },
    { name: "Seats", path: "/admin/seats", icon: Armchair },
    { name: "Bookings", path: "/admin/bookings", icon: Ticket },
    { name: "Ticket Check-In", path: "/admin/check-in", icon: QrCode }
];

function AdminLayout() {

    const { user, logout } = useAuth();

    const [menuOpen, setMenuOpen] = useState(false);

    useEffect(() => {
        function handleKeyDown(event) {
            if (event.key === "Escape") {
                setMenuOpen(false);
            }
        }

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, []);

    return (
        <div className="admin-layout">

            <aside
                id="admin-sidebar"
                className={`admin-sidebar ${menuOpen ? "is-open" : ""}`}
            >
                <div className="admin-brand">
                    <h1>CineGo</h1>
                    <span>ADMIN PANEL</span>
                </div>

                <nav className="admin-navigation">
                    {menuItems.map((item) => {
                        const Icon = item.icon;

                        return (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                end={item.path === "/admin"}
                                onClick={() => setMenuOpen(false)}
                                className={({ isActive }) =>
                                    `admin-link ${isActive ? "active" : ""}`
                                }
                            >
                                <Icon size={20} />
                                <span>{item.name}</span>
                            </NavLink>
                        );
                    })}
                </nav>
            </aside>

            {menuOpen && (
                <div
                    className="admin-mobile-overlay"
                    onClick={() => setMenuOpen(false)}
                    aria-hidden="true"
                />
            )}

            <div className="admin-main">

                <header className="admin-header">

                    <div className="admin-header-title">
                        <button
                            type="button"
                            className="admin-menu-toggle"
                            onClick={() => setMenuOpen(open => !open)}
                            aria-label={
                                menuOpen
                                    ? "Close navigation"
                                    : "Open navigation"
                            }
                            aria-expanded={menuOpen}
                            aria-controls="admin-sidebar"
                        >
                            {menuOpen
                                ? <X size={24} />
                                : <Menu size={24} />
                            }
                        </button>

                        <h2>Admin Panel</h2>
                    </div>

                    <div className="admin-profile">
                        <span>{user?.name}</span>
                        <button type="button" className="cg-button cg-button-outline" onClick={logout}>Logout</button>
                    </div>

                </header>

                <main className="admin-content">
                    <Outlet />
                </main>

            </div>
        </div>
    );
}

export default AdminLayout;
