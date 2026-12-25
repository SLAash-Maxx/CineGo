import { useState } from "react";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import {
    createHall,
    extractApiError,
    updateHall
} from "../services/cinemaService";
import "./HallFormModal.css";

const SCREEN_TYPE_SUGGESTIONS = ["2D", "3D", "IMAX", "Dolby Atmos", "VIP"];

const buildInitialValues = (initialData, defaultCinemaId) => ({
    cinemaId: initialData?.cinemaId || defaultCinemaId || "",
    name: initialData?.name || "",
    screenType: initialData?.screenType || "",
    status: initialData?.status || "active"
});

const validateForm = (values) => {
    const errors = {};
    const name = values.name.trim();
    const screenType = values.screenType.trim();

    if (!values.cinemaId) {
        errors.cinemaId = "Please select a parent cinema branch.";
    }

    if (name.length < 1 || name.length > 80) {
        errors.name = "Hall name must be between 1 and 80 characters.";
    }

    if (screenType.length < 2 || screenType.length > 50) {
        errors.screenType = "Screen type must be between 2 and 50 characters.";
    }

    if (values.status !== "active" && values.status !== "inactive") {
        errors.status = "Status must be active or inactive.";
    }

    return errors;
};

function HallFormModal({
    open,
    mode = "create",
    initialData = null,
    cinemas = [],
    defaultCinemaId = "",
    onClose,
    onSaved
}) {
    const [values, setValues] = useState(() =>
        buildInitialValues(initialData, defaultCinemaId)
    );
    const [fieldErrors, setFieldErrors] = useState({});
    const [submitError, setSubmitError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const isEdit = mode === "edit";

    const selectableCinemas = cinemas.filter(
        (cinema) =>
            cinema.status === "active" ||
            (isEdit && cinema._id === initialData?.cinemaId)
    );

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
            cinemaId: values.cinemaId,
            name: values.name.trim(),
            screenType: values.screenType.trim(),
            status: values.status
        };

        setSubmitting(true);

        try {
            const response = isEdit
                ? await updateHall(initialData._id, payload)
                : await createHall(payload);

            onSaved(response?.data || payload, mode);
            onClose();
        } catch (err) {
            setSubmitError(
                extractApiError(
                    err,
                    isEdit ? "Failed to update hall." : "Failed to create hall."
                )
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal
            open={open}
            title={isEdit ? "Edit Hall" : "Add Hall"}
            onClose={submitting ? () => {} : onClose}
        >
            <form className="cg-hall-form" onSubmit={handleSubmit} noValidate>
                {submitError && (
                    <div className="cg-hall-form-error" role="alert">
                        {submitError}
                    </div>
                )}

                <div className="cg-hall-form-select-group">
                    <label htmlFor="hall-form-cinema">Cinema Branch</label>
                    <select
                        id="hall-form-cinema"
                        className="cg-hall-form-select"
                        value={values.cinemaId}
                        onChange={handleChange("cinemaId")}
                        disabled={submitting || selectableCinemas.length === 0}
                    >
                        <option value="">Select a cinema branch</option>
                        {selectableCinemas.map((cinema) => (
                            <option key={cinema._id} value={cinema._id}>
                                {cinema.name} — {cinema.location}
                                {cinema.status === "inactive" ? " (Inactive)" : ""}
                            </option>
                        ))}
                    </select>
                    {fieldErrors.cinemaId && (
                        <span className="cg-input-error">{fieldErrors.cinemaId}</span>
                    )}
                </div>

                <Input
                    label="Hall Name"
                    placeholder="e.g. Hall 1, Gold Lounge"
                    value={values.name}
                    onChange={handleChange("name")}
                    error={fieldErrors.name}
                    required
                    disabled={submitting}
                />

                <Input
                    label="Screen Type"
                    placeholder="e.g. IMAX, Dolby Atmos, 3D, 2D, VIP"
                    list="cg-screen-type-options"
                    value={values.screenType}
                    onChange={handleChange("screenType")}
                    error={fieldErrors.screenType}
                    required
                    disabled={submitting}
                />
                <datalist id="cg-screen-type-options">
                    {SCREEN_TYPE_SUGGESTIONS.map((type) => (
                        <option key={type} value={type} />
                    ))}
                </datalist>

                <div className="cg-hall-form-select-group">
                    <label htmlFor="hall-form-status">Status</label>
                    <select
                        id="hall-form-status"
                        className="cg-hall-form-select"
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

                <p className="cg-hall-capacity-note">
                    Seat capacity is derived automatically from physical seats configured in Seat Management.
                </p>

                <div className="cg-hall-form-actions">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onClose}
                        disabled={submitting}
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        variant="primary"
                        disabled={submitting || selectableCinemas.length === 0}
                    >
                        {submitting
                            ? isEdit
                                ? "Saving..."
                                : "Creating..."
                            : isEdit
                                ? "Save Changes"
                                : "Create Hall"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

export default HallFormModal;
