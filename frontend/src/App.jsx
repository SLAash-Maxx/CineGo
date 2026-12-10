import {
    BrowserRouter,
    Routes,
    Route
} from "react-router-dom";

import AdminLayout from "./layouts/AdminLayout";
import CustomerLayout from "./layouts/CustomerLayout";
import Placeholder from "./components/Placeholder";
import UITest from "./components/UITest";
import ConnectionTest from "./components/ConnectionTest";

function App() {
    return (
        <BrowserRouter>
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
                        <Placeholder title="Booking"
                            description="Booking Management" />
                    } />

                    <Route path="my-bookings" element={
                        <Placeholder title="My Bookings"
                            description="Booking History" />
                    } />

                    <Route path="login" element={
                        <Placeholder title="Login"
                            description="User Management" />
                    } />

                    <Route path="register" element={
                        <Placeholder title="Register"
                            description="User Registration" />
                    } />

                </Route>

                {/* Admin Routes */}

                <Route path="/admin" element={<AdminLayout />}>
                    
                    <Route path="ui-test" element={<UITest />} />
                    <Route path="connection-test" element={<ConnectionTest />} />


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
        </BrowserRouter>
    );
}

export default App;