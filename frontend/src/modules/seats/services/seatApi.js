
import api from "../../../services/api";

export async function fetchSeatAvailability(
    showtimeId,
    options = {}
) {
    const response = await api.get(
        `/api/seats/availability/${encodeURIComponent(showtimeId)}`,
        {
            signal: options.signal
        }
    );

    return response.data;
}

export async function holdSeats(showtimeId, seatIds) {
    const response = await api.post(
        "/api/seats/hold",
        {
            showtimeId,
            seatIds
        }
    );

    return response.data;
}

export async function releaseSeats(showtimeId, seatIds) {
    const response = await api.post(
        "/api/seats/release",
        {
            showtimeId,
            seatIds
        }
    );

    return response.data;
}

export async function fetchSeatsByHall(
    hallId,
    options = {}
) {
    const response = await api.get(
        `/api/seats/hall/${encodeURIComponent(hallId)}`,
        {
            signal: options.signal
        }
    );

    return response.data;
}
