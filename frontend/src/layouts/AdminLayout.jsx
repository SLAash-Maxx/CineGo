import { NavLink, Outlet } from "react-router-dom";
import {
    LayoutDashboard,
    Users,
    Film,
    Building2,
    CalendarClock,
    Armchair,
    Ticket
} from "lucide-react";

import "./AdminLayout.css";

const menuItems = [
    { name: "Dashboard", path: "/admin", icon: LayoutDashboard },
    { name: "Users", path: "/admin/users", icon: Users },
    { name: "Movies", path: "/admin/movies", icon: Film },
    { name: "Cinemas & Halls", path: "/admin/cinemas", icon: Building2 },
    { name: "Showtimes", path: "/admin/showtimes", icon: CalendarClock },
    { name: "Seats", path: "/admin/seats", icon: Armchair },
    { name: "Bookings", path: "/admin/bookings", icon: Ticket }
];

function AdminLayout() {
    return (
        <div className="admin-layout">

            <aside className="admin-sidebar">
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

            <div className="admin-main">

                <header className="admin-header">
                    <h2>Admin Panel</h2>

                    <div className="admin-profile">
                        <span>Administrator</span>
                        <div className="admin-avatar">A</div>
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