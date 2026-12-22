const futureDate = (days) =>
    new Date(
        Date.now() + days * 86400000
    ).toISOString();

const pastDate = (days) =>
    new Date(
        Date.now() - days * 86400000
    ).toISOString();

export const mockBookingHistory = [
    {
        _id: "675000000000000000000101",
        bookingReference: "CG-DEMO-1001",
        simulated: true,
        showtimeId: "675000000000000000000201",

        movie: {
            title: "Interstellar",
            language: "English",
            duration: 169
        },

        cinema: {
            name: "CineGo Colombo"
        },

        hall: {
            name: "Hall 01",
            screenType: "IMAX"
        },

        startTime: futureDate(2),

        selectedSeats: [
            {
                _id: "675000000000000000000301",
                row: "A",
                seatNumber: 1
            },
            {
                _id: "675000000000000000000302",
                row: "A",
                seatNumber: 2
            }
        ],

        seatCount: 2,
        ticketPrice: 1500,
        totalAmount: 3000,
        currency: "LKR",

        bookingStatus: "confirmed",
        paymentStatus: "paid",

        transactionId: "DEMO-TXN-1001",
        confirmedAt: pastDate(1),
        createdAt: pastDate(1)
    },

    {
        _id: "675000000000000000000102",
        bookingReference: "CG-DEMO-1002",
        simulated: true,
        showtimeId: "675000000000000000000202",

        movie: {
            title: "Inception",
            language: "English",
            duration: 148
        },

        cinema: {
            name: "CineGo Kandy"
        },

        hall: {
            name: "Hall 02",
            screenType: "Standard"
        },

        startTime: futureDate(4),

        selectedSeats: [
            {
                _id: "675000000000000000000303",
                row: "B",
                seatNumber: 5
            }
        ],

        seatCount: 1,
        ticketPrice: 1200,
        totalAmount: 1200,
        currency: "LKR",

        bookingStatus: "pending",
        paymentStatus: "pending",

        createdAt: pastDate(1)
    },

    {
        _id: "675000000000000000000103",
        bookingReference: "CG-DEMO-1003",
        simulated: true,
        showtimeId: "675000000000000000000203",

        movie: {
            title: "The Dark Knight",
            language: "English",
            duration: 152
        },

        cinema: {
            name: "CineGo Colombo"
        },

        hall: {
            name: "Hall 03",
            screenType: "Standard"
        },

        startTime: pastDate(3),

        selectedSeats: [
            {
                _id: "675000000000000000000304",
                row: "C",
                seatNumber: 7
            },
            {
                _id: "675000000000000000000305",
                row: "C",
                seatNumber: 8
            }
        ],

        seatCount: 2,
        ticketPrice: 1000,
        totalAmount: 2000,
        currency: "LKR",

        bookingStatus: "cancelled",
        paymentStatus: "refunded",

        transactionId: "DEMO-TXN-1003",
        confirmedAt: pastDate(5),
        createdAt: pastDate(5),
        cancelledAt: pastDate(4)
    }
];