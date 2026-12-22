import { AlertTriangle } from "lucide-react";
import Button from "../../../components/ui/Button";
import Modal from "../../../components/ui/Modal";
import "./ConfirmDeactivateModal.css";

function ConfirmDeactivateModal({
    open,
    title = "Confirm Deactivation",
    itemName = "",
    description = "Deactivating marks this record as inactive while preserving historical records and references.",
    confirmLabel = "Deactivate",
    submitting = false,
    error = "",
    onConfirm,
    onClose
}) {
    return (
        <Modal
            open={open}
            title={title}
            onClose={submitting ? () => {} : onClose}
        >
            <div className="cg-confirm-deactivate">
                <div className="cg-confirm-warning-box">
                    <AlertTriangle size={20} aria-hidden="true" />
                    <div>
                        <p className="cg-confirm-heading">
                            Are you sure you want to deactivate{" "}
                            <strong>{itemName || "this record"}</strong>?
                        </p>
                        <p className="cg-confirm-description">{description}</p>
                    </div>
                </div>

                {error && (
                    <div className="cg-confirm-error" role="alert">
                        {error}
                    </div>
                )}

                <div className="cg-confirm-actions">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onClose}
                        disabled={submitting}
                    >
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        variant="danger"
                        onClick={onConfirm}
                        disabled={submitting}
                    >
                        {submitting ? "Deactivating..." : confirmLabel}
                    </Button>
                </div>
            </div>
        </Modal>
    );
}

export default ConfirmDeactivateModal;
