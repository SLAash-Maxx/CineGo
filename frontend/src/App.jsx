import {
    BrowserRouter,
    Routes,
    Route
} from "react-router-dom";

import AdminLayout from "./layouts/AdminLayout";
import CustomerLayout from "./layouts/CustomerLayout";
import Placeholder from "./components/Placeholder";
import RegisterPage from "./modules/users/customer/RegisterPage";
import LoginPage from "./modules/users/customer/LoginPage";
import ProfilePage from "./modules/users/customer/ProfilePage";
import AuthProvider from "./context/AuthProvider";
import ProtectedRoute from "./components/ProtectedRoute";

function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
            <Routes>

                {/* Customer Routes */}

                <Route path="/" element={<CustomerLayout />}>

                    <Route index element={
                        <Placeholder title="Home"
                            description="Welcome to CineGo" />
                    } />

                    <Route path="movies" element={
                        <Placeholder title="Movies"
                            description="Movie Management" />
                    } />

                    <Route path="cinemas" element={
                        <Placeholder title="Cinemas"
                            description="Cinema Management" />
                    } />

                    <Route path="showtimes" element={
                        <Placeholder title="Showtimes"
                            description="Showtime Management" />
                    } />

                    <Route path="seats" element={
                        <Placeholder title="Select Seats"
                            description="Seat Management" />
                    } />

                    <Route path="booking" element={
                        <ProtectedRoute>
                            <Placeholder title="Booking"
                                description="Booking Management" />
                        </ProtectedRoute>
                    } />

                    <Route path="my-bookings" element={
                        <ProtectedRoute>
                            <Placeholder title="My Bookings"
                                description="Booking History" />
                        </ProtectedRoute>
                    } />

                    <Route path="login" element={<LoginPage />} />

                    <Route path="register" element={<RegisterPage />} />

                    <Route path="profile" element={
                        <ProtectedRoute><ProfilePage /></ProtectedRoute>
                    } />

                </Route>

                {/* Admin Routes */}

                <Route path="/admin" element={
                    <ProtectedRoute role="admin">
                        <AdminLayout />
                    </ProtectedRoute>
                }>

                    <Route index element={
                        <Placeholder title="Dashboard"
                            description="CineGo Administration" />
                    } />

                    <Route path="users" element={
                        <Placeholder title="User Management"
                            description="Member 1 Module" />
                    } />

                    <Route path="movies" element={
                        <Placeholder title="Movie Management"
                            description="Member 2 Module" />
                    } />

                    <Route path="cinemas" element={
                        <Placeholder title="Cinema & Hall Management"
                            description="Member 3 Module" />
                    } />

                    <Route path="showtimes" element={
                        <Placeholder title="Showtime Management"
                            description="Member 4 Module" />
                    } />

                    <Route path="seats" element={
                        <Placeholder title="Seat Management"
                            description="Member 5 Module" />
                    } />

                    <Route path="bookings" element={
                        <Placeholder title="Booking Management"
                            description="Member 6 Module" />
                    } />

                </Route>

                {/* Not Found */}

                <Route path="*" element={
                    <Placeholder title="404"
                        description="Page Not Found" />
                } />

            </Routes>
            </AuthProvider>
        </BrowserRouter>
    );
}

export default App;