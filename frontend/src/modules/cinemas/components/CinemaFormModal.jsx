import { useState } from "react";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import {
    createCinema,
    extractApiError,
    updateCinema
} from "../services/cinemaService";
import "./CinemaFormModal.css";

const CONTACT_PATTERN = /^[+]?[\d\s-]{7,20}$/;

const buildInitialValues = (initialData) => ({
    name: initialData?.name || "",
    location: initialData?.location || "",
    address: initialData?.address || "",
    contactNumber: initialData?.contactNumber || "",
    status: initialData?.status || "active"
});

const validateForm = (values) => {
    const errors = {};
    const name = values.name.trim();
    const location = values.location.trim();
    const address = values.address.trim();
    const contactNumber = values.contactNumber.trim();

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

    if (values.status !== "active" && values.status !== "inactive") {
        errors.status = "Status must be active or inactive.";
    }

    return errors;
};

function CinemaFormModal({ open, mode = "create", initialData = null, onClose, onSaved }) {
    const [values, setValues] = useState(() => buildInitialValues(initialData));
    const [fieldErrors, setFieldErrors] = useState({});
    const [submitError, setSubmitError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const isEdit = mode === "edit";

    const handleChange = (field) => (event) => {
        const nextValue = event.target.value;
        setValues((prev) => ({ ...prev, [field]: nextValue }));
        if (fieldErrors[field]) {
            setFieldErrors((prev) => ({ ...prev, [field]: "" }));
        }
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setSubmitError("");

        const errors = validateForm(values);
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        const payload = {
            name: values.name.trim(),
            location: values.location.trim(),
            address: values.address.trim(),
            contactNumber: values.contactNumber.trim(),
            status: values.status
        };

        setSubmitting(true);

        try {
            const response = isEdit
                ? await updateCinema(initialData._id, payload)
                : await createCinema(payload);

            onSaved(response?.data || payload, mode);
            onClose();
        } catch (err) {
            setSubmitError(
                extractApiError(
                    err,
                    isEdit ? "Failed to update cinema branch." : "Failed to create cinema branch."
                )
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal
            open={open}
            title={isEdit ? "Edit Cinema Branch" : "Add Cinema Branch"}
            onClose={submitting ? () => {} : onClose}
        >
            <form className="cg-cinema-form" onSubmit={handleSubmit} noValidate>
                {submitError && (
                    <div className="cg-cinema-form-error" role="alert">
                        {submitError}
                    </div>
                )}

                <Input
                    label="Cinema Name"
                    placeholder="e.g. CineGo Colombo Central"
                    value={values.name}
                    onChange={handleChange("name")}
                    error={fieldErrors.name}
                    required
                    disabled={submitting}
                />

                <Input
                    label="Location (City)"
                    placeholder="e.g. Colombo"
                    value={values.location}
                    onChange={handleChange("location")}
                    error={fieldErrors.location}
                    required
                    disabled={submitting}
                />

                <Input
                    label="Address"
                    placeholder="e.g. 120 Lotus Tower Avenue, Colombo 02"
                    value={values.address}
                    onChange={handleChange("address")}
                    error={fieldErrors.address}
                    required
                    disabled={submitting}
                />

                <Input
                    label="Contact Number"
                    placeholder="e.g. +94 11 555 0101"
                    value={values.contactNumber}
                    onChange={handleChange("contactNumber")}
                    error={fieldErrors.contactNumber}
                    required
                    disabled={submitting}
                />

                <div className="cg-cinema-form-select-group">
                    <label htmlFor="cinema-form-status">Status</label>
                    <select
                        id="cinema-form-status"
                        className="cg-cinema-form-select"
                        value={values.status}
                        onChange={handleChange("status")}
                        disabled={submitting}
                    >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                    </select>
                    {fieldErrors.status && (
                        <span className="cg-input-error">{fieldErrors.status}</span>
                    )}
                </div>

                <div className="cg-cinema-form-actions">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onClose}
                        disabled={submitting}
                    >
                        Cancel
                    </Button>
                    <Button type="submit" variant="primary" disabled={submitting}>
                        {submitting
                            ? isEdit
                                ? "Saving..."
                                : "Creating..."
                            : isEdit
                                ? "Save Changes"
                                : "Create Cinema"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

export default CinemaFormModal;
