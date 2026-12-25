import React from "react";
import { day } from "../../../staticData/data.js";
import { RecordTable, column } from "../../../components/RecordTable.jsx";

const date = (key, label) => ({
  label,
  render: (row) => (row[key] ? day(row[key]) : "—"),
});
const columns = [
  { label: "Code", render: (row) => row.Code || "—" },
  column("Description"),
  column("FiscalYear", "Fiscal year"),
  date("StartDate", "Start date"),
  date("EndDate", "End date"),
  { label: "Status", render: (row) => (row.Closed ? "Closed" : "Open") },
];

export function CalendarList({ rows, busy, onEdit }) {
  return (
    <RecordTable
      rows={rows}
      columns={columns}
      noun="calendars"
      busy={busy}
      action={(row) =>
        onEdit && (
          <button type="button" onClick={() => onEdit(row)}>
            Edit
          </button>
        )
      }
    />
  );
}
