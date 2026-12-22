
export function validateProfile({ name, phone }) {
    const errors = {};

    if (!name.trim()) errors.name = "Name is required";
    else if (name.trim().length > 80) errors.name = "Name must be 80 characters or fewer";

    if (phone.trim().length > 20) errors.phone = "Phone number must be 20 characters or fewer";

    return errors;
}