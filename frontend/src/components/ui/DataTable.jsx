import "./DataTable.css";

function DataTable({ columns = [], rows = [] }) {
    return (
        <div className="cg-table-container">
            <table className="cg-table">
                <thead>
                    <tr>
                        {columns.map((column) => (
                            <th key={column.key}>
                                {column.label}
                            </th>
                        ))}
                    </tr>
                </thead>

                <tbody>
                    {rows.length === 0 ? (
                        <tr>
                            <td colSpan={columns.length || 1}>
                                No records found.
                            </td>
                        </tr>
                    ) : (
                        rows.map((row) => (
                            <tr key={row._id || row.id}>
                                {columns.map((column) => (
                                    <td key={column.key}>
                                        {column.render
                                            ? column.render(row)
                                            : row[column.key]}
                                    </td>
                                ))}
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
        </div>
    );
}

export default DataTable;