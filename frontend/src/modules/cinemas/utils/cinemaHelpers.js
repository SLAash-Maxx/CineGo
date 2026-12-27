const CONTACT_PATTERN = /^[+]?[\d\s-]{7,20}$/;

export const validateCinemaForm = (values = {}) => {
    const errors = {};
    const name = String(values.name || "").trim();
    const location = String(values.location || "").trim();
    const address = String(values.address || "").trim();
    const contactNumber = String(values.contactNumber || "").trim();
    const status = values.status;

    if (name.length < 2 || name.length > 120) {
        errors.name = "Cinema name must be between 2 and 120 characters.";
    }

    if (location.length < 2 || location.length > 100) {
        errors.location = "Location must be between 2 and 100 characters.";
    }

    if (address.length < 5 || address.length > 250) {
        errors.address = "Address must be between 5 and 250 characters.";
    }

    const digitCount = contactNumber.replace(/\D/g, "").length;
    if (!CONTACT_PATTERN.test(contactNumber) || digitCount < 7 || digitCount > 15) {
        errors.contactNumber = "Enter a valid phone number (7-15 digits, e.g. +94 11 555 0101).";
    }

    if (status !== "active" && status !== "inactive") {
        errors.status = "Status must be active or inactive.";
    }

    return errors;
};

export const validateHallForm = (values = {}) => {
    const errors = {};
    const cinemaId = String(values.cinemaId || "").trim();
    const name = String(values.name || "").trim();
    const screenType = String(values.screenType || "").trim();
    const status = values.status;

    if (!cinemaId) {
        errors.cinemaId = "Please select a parent cinema branch.";
    }

    if (name.length < 1 || name.length > 80) {
        errors.name = "Hall name must be between 1 and 80 characters.";
    }

    if (screenType.length < 2 || screenType.length > 50) {
        errors.screenType = "Screen type must be between 2 and 50 characters.";
    }

    if (status !== "active" && status !== "inactive") {
        errors.status = "Status must be active or inactive.";
    }

    return errors;
};

export const buildShowtimesUrl = ({ cinemaId = "", hallId = "" } = {}) => {
    const params = new URLSearchParams();
    const trimmedCinemaId = String(cinemaId || "").trim();
    const trimmedHallId = String(hallId || "").trim();

    if (trimmedCinemaId) {
        params.set("cinemaId", trimmedCinemaId);
    }

    if (trimmedHallId) {
        params.set("hallId", trimmedHallId);
    }

    const query = params.toString();
    return query ? `/showtimes?${query}` : "/showtimes";
};

export const filterCustomerCinemas = (
    cinemas = [],
    { search = "", location = "all" } = {}
) => {
    if (!Array.isArray(cinemas)) {
        return [];
    }

    const term = String(search || "").trim().toLowerCase();
    const normalizedLocation = String(location || "all").trim().toLowerCase();

    return cinemas.filter((cinema) => {
        const matchesLocation =
            normalizedLocation === "all" ||
            normalizedLocation === "" ||
            String(cinema?.location || "").trim().toLowerCase() === normalizedLocation;

        const matchesSearch =
            !term ||
            String(cinema?.name || "").toLowerCase().includes(term) ||
            String(cinema?.location || "").toLowerCase().includes(term) ||
            String(cinema?.address || "").toLowerCase().includes(term);

        return matchesLocation && matchesSearch;
    });
};
