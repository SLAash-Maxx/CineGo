
import {
    fetchSeatAvailability
} from "../../seats/services/seatApi.js";

import {
    validateCheckoutSelection
} from "../utils/checkoutSelection.js";

import {
    resolveCheckoutSeats
} from "../utils/checkoutSeats.js";

export async function fetchCheckoutSeats(
    selection,
    options = {}
) {
    const validatedSelection =
        validateCheckoutSelection(selection);

    const response = await fetchSeatAvailability(
        validatedSelection.showtimeId,
        options
    );

    return resolveCheckoutSeats(
        validatedSelection,
        response
    );
}
