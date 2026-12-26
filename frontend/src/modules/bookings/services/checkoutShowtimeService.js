import api from "../../../services/api.js";
import { isValidObjectId } from "../../seats/utils/seatSelection.js";
import { resolveCheckoutShowtime } from "../utils/checkoutShowtime.js";

export async function fetchCheckoutShowtime(
    showtimeId,
    options = {}
) {
    if (!isValidObjectId(showtimeId)) {
        throw new Error("Invalid showtime ID.");
    }

    const normalizedId = showtimeId.toLowerCase();

    const response = await api.get(
        `/api/showtimes/${encodeURIComponent(normalizedId)}`,
        {
            signal: options.signal
        }
    );

    return resolveCheckoutShowtime(
        normalizedId,
        response.data
    );
}