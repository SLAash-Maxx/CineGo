import {BrowserRouter,Routes,Route} from "react-router-dom";
import SeatManagement from "./modules/seats/admin/SeatManagement";
import SeatSelection from "./modules/seats/customer/SeatSelection";
import AdminLayout from "./layouts/AdminLayout";
import CustomerLayout from "./layouts/CustomerLayout";
import Placeholder from "./components/Placeholder";
import RegisterPage from "./modules/users/customer/RegisterPage";
import LoginPage from "./modules/users/customer/LoginPage";
import ProfilePage from "./modules/users/customer/ProfilePage";
import AuthProvider from "./context/AuthProvider";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminMoviesPage from "./modules/movies/admin/AdminMoviesPage";
import CustomerMoviesPage from "./modules/movies/customer/CustomerMoviesPage";
import MovieDetailsPage from "./modules/movies/customer/MovieDetailsPage";
import AdminCinemasPage from "./modules/cinemas/admin/AdminCinemasPage";
import CustomerCinemasPage from "./modules/cinemas/customer/CustomerCinemasPage";
import ShowtimeManagement from "./modules/showtimes/admin/ShowtimeManagement";
import ShowtimeBrowser from "./modules/showtimes/customer/ShowtimeBrowser";
import Checkout from "./modules/bookings/customer/Checkout";
import BookingConfirmation from "./modules/bookings/customer/BookingConfirmation";
import MyBookings from "./modules/bookings/customer/MyBookings";
import BookingManagement from "./modules/bookings/admin/BookingManagement";
import TicketCheckIn from "./modules/bookings/admin/TicketCheckIn";

function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
            <Routes>

                {/* Customer Routes */}

                <Route path="/" element={<CustomerLayout />}>

                    <Route index element={
                        <Placeholder
                            title="Home"
                            description="Welcome to CineGo"
                        />
                    } />

                    <Route path="movies" element={<CustomerMoviesPage />} />
                    <Route path="movies/:id" element={<MovieDetailsPage />} />

                    <Route path="cinemas" element={<CustomerCinemasPage />} />

                    <Route path="showtimes" element={
                        <ShowtimeBrowser />
                    } />

                    <Route
                        path="seats"
                        element={<SeatSelection />}
                    />

                    <Route
                        path="seats/:showtimeId"
                        element={<SeatSelection />}
                    />

                    <Route path="booking" element={
                        <ProtectedRoute><Checkout /></ProtectedRoute>
                    } />

                    <Route path="booking/confirmation" element={
                        <ProtectedRoute><BookingConfirmation /></ProtectedRoute>
                    } />

                    <Route path="my-bookings" element={
                        <ProtectedRoute><MyBookings /></ProtectedRoute>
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
                        <Placeholder
                            title="Dashboard"
                            description="CineGo Administration"
                        />
                    } />

                    <Route path="users" element={
                        <Placeholder
                            title="User Management"
                            description="Member 1 Module"
                        />
                    } />

                    <Route path="movies" element={<AdminMoviesPage />} />

                    <Route
                        path="cinemas"
                        element={<AdminCinemasPage />}
                    />

                    <Route path="showtimes" element={
                        <ShowtimeManagement />
                    } />

                    <Route
                        path="seats"
                        element={<SeatManagement />}
                    />

                    <Route
                        path="bookings"
                        element={<BookingManagement />}
                    />

                    <Route
                        path="check-in"
                        element={<TicketCheckIn />}
                    />

                </Route>

                {/* Not Found */}

                <Route path="*" element={
                    <Placeholder
                        title="404"
                        description="Page Not Found"
                    />
                } />

            </Routes>
            </AuthProvider>
        </BrowserRouter>
    );
}

export default App;