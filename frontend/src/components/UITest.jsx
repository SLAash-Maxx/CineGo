import { useState } from "react";
import Button from "./ui/Button";
import Input from "./ui/Input";
import DataTable from "./ui/DataTable";
import Modal from "./ui/Modal";

function UITest() {
    const [open, setOpen] = useState(false);
    const [name, setName] = useState("");

    const columns = [
        { key: "id", label: "ID" },
        { key: "name", label: "Name" },
        { key: "status", label: "Status" }
    ];

    const rows = [
        { id: 1, name: "Sample Record 1", status: "Active" },
        { id: 2, name: "Sample Record 2", status: "Inactive" }
    ];

    return (
        <section>
            <h1>Common UI Components Test</h1>

            <h2>Buttons</h2>

            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                <Button>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="danger">Delete</Button>
                <Button variant="outline">Cancel</Button>
            </div>

            <h2>Input</h2>

            <Input
                label="Name"
                placeholder="Enter name"
                value={name}
                onChange={(e) => setName(e.target.value)}
            />

            <p>Entered value: {name}</p>

            <h2>Data Table</h2>

            <DataTable columns={columns} rows={rows} />

            <h2>Modal</h2>

            <Button onClick={() => setOpen(true)}>
                Open Modal
            </Button>

            <Modal
                open={open}
                title="Test Modal"
                onClose={() => setOpen(false)}
            >
                <p>Modal is working successfully.</p>

                <Button onClick={() => setOpen(false)}>
                    Close
                </Button>
            </Modal>
        </section>
    );
}

export default UITest;