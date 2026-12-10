import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import "./Modal.css";

function Modal({ open, title, onClose, children }) {
    const dialogRef = useRef(null);
    const titleId = useId();

    useEffect(() => {
        const dialog = dialogRef.current;

        if (open && !dialog.open) {
            dialog.showModal();
        } else if (!open && dialog.open) {
            dialog.close();
        }
    }, [open]);

    return (
        <dialog
            ref={dialogRef}
            className="cg-modal"
            aria-labelledby={titleId}
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
        >
            <div className="cg-modal-header">
                <h2 id={titleId}>{title}</h2>

                <button
                    type="button"
                    className="cg-modal-close"
                    aria-label="Close dialog"
                    onClick={onClose}
                >
                    <X size={22} />
                </button>
            </div>

            <div className="cg-modal-body">
                {children}
            </div>
        </dialog>
    );
}

export default Modal;