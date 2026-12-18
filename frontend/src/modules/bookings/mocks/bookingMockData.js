export const mockBookingData = {
    showtimeId: "675000000000000000000001",

    movie: {
        _id: "675000000000000000000002",
        title: "Interstellar",
        language: "English",
        duration: 169
    },

    cinema: {
        _id: "675000000000000000000003",
        name: "CineGo Colombo"
    },

    hall: {
        _id: "675000000000000000000004",
        name: "Hall 01",
        screenType: "IMAX"
    },

    startTime: new Date(
        Date.now() + 24 * 60 * 60 * 1000
    ).toISOString(),

    ticketPrice: 1500,

    selectedSeats: [
        {
            _id: "675000000000000000000005",
            row: "A",
            seatNumber: 1,
            seatType: "standard"
        },
        {
            _id: "675000000000000000000006",
            row: "A",
            seatNumber: 2,
            seatType: "standard"
        }
    ]
};