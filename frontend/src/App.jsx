import {
    BrowserRouter,
    Routes,
    Route
} from "react-router-dom";

import SeatManagement from "./modules/seats/admin/SeatManagement";
import SeatSelection from "./modules/seats/customer/SeatSelection";
import AdminLayout from "./layouts/AdminLayout";
import CustomerLayout from "./layouts/CustomerLayout";
import Placeholder from "./components/Placeholder";
import AdminCinemasPage from "./modules/cinemas/admin/AdminCinemasPage";
import ShowtimeManagement from "./modules/showtimes/admin/ShowtimeManagement";
import ShowtimeBrowser from "./modules/showtimes/customer/ShowtimeBrowser";
import Checkout from "./modules/bookings/customer/Checkout";
import BookingConfirmation from "./modules/bookings/customer/BookingConfirmation";

function App() {
    return (
        <BrowserRouter>
            <Routes>

                {/* Customer Routes */}

                <Route path="/" element={<CustomerLayout />}>

                    <Route index element={
                        <Placeholder
                            title="Home"
                            description="Welcome to CineGo"
                        />
                    } />

                    <Route path="movies" element={
                        <Placeholder
                            title="Movies"
                            description="Movie Management"
                        />
                    } />

                    <Route path="cinemas" element={
                        <Placeholder
                            title="Cinemas"
                            description="Cinema Management"
                        />
                    } />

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
                        <Checkout />
                    } />

                    <Route
                        path="booking/confirmation"
                        element={<BookingConfirmation />}
                    />

                    <Route path="my-bookings" element={
                        <Placeholder
                            title="My Bookings"
                            description="Booking History"
                        />
                    } />

                    <Route path="login" element={
                        <Placeholder
                            title="Login"
                            description="User Management"
                        />
                    } />

                    <Route path="register" element={
                        <Placeholder
                            title="Register"
                            description="User Registration"
                        />
                    } />

                </Route>

                {/* Admin Routes */}

                <Route path="/admin" element={<AdminLayout />}>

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

                    <Route path="movies" element={
                        <Placeholder
                            title="Movie Management"
                            description="Member 2 Module"
                        />
                    } />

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

                    <Route path="bookings" element={
                        <Placeholder
                            title="Booking Management"
                            description="Member 6 Module"
                        />
                    } />

                </Route>

                {/* Not Found */}

                <Route path="*" element={
                    <Placeholder
                        title="404"
                        description="Page Not Found"
                    />
                } />

            </Routes>
        </BrowserRouter>
    );
}

export default App;