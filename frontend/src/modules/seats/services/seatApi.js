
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

export async function fetchActiveSeatHold(showtimeId, signal) {
    const response = await api.get(
        `/api/seats/hold/${encodeURIComponent(showtimeId)}`,
        { signal, timeout: 10000 }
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

export async function fetchSeatById(
    seatId,
    options = {}
) {
    const response = await api.get(
        `/api/seats/${encodeURIComponent(seatId)}`,
        {
            signal: options.signal
        }
    );

    return response.data;
}

export async function createSeat(seat) {
    const response = await api.post(
        "/api/seats",
        {
            hallId: seat.hallId,
            row: seat.row,
            seatNumber: seat.seatNumber,
            seatType: seat.seatType,
            status: seat.status
        }
    );

    return response.data;
}

export async function updateSeat(seatId, updates) {
    const response = await api.put(
        `/api/seats/${encodeURIComponent(seatId)}`,
        {
            seatType: updates.seatType,
            status: updates.status
        }
    );

    return response.data;
}

export async function deleteSeat(seatId) {
    const response = await api.delete(
        `/api/seats/${encodeURIComponent(seatId)}`
    );

    return response.data;
}