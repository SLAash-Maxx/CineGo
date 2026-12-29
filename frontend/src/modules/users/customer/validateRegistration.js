
export function validateRegistration({ name, email, phone, password, confirmPassword }) {
    const errors = {};

    if (!name.trim()) errors.name = "Name is required";
    else if (name.trim().length > 80) errors.name = "Name must be 80 characters or fewer";

    if (!email.trim()) errors.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = "Enter a valid email address";

    if (phone.trim().length > 20) errors.phone = "Phone number must be 20 characters or fewer";

    if (password.length < 8) errors.password = "Password must be at least 8 characters";
    else if (new TextEncoder().encode(password).length > 72) errors.password = "Password is too long";

    if (confirmPassword !== password) errors.confirmPassword = "Passwords do not match";

    return errors;
}