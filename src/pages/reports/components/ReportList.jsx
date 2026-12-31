import React from "react";
import { RecordTable, column } from "../../../components/RecordTable.jsx";
import { reportDetails } from "../reportTypes.js";

const columns = [
  column("label", "Report"),
  { label: "Category", render: (row) => row.category || "Other" },
  {
    label: "Description",
    render: (row) => (
      <span className="report-about">
        {row.about || "This report is not available in the app yet."}
      </span>
    ),
  },
];

// `reports` is GenericList/GetUserReports in a server session, null in a demo
// one, where `labelOf` names the reports the user may see.
function listedReports(reports, labelOf) {
  if (!reports)
    return reportDetails
      .map((row) => ({ ...row, label: labelOf(row.name) }))
      .filter((row) => row.label);
  // Two roles can grant the same report.
  const names = [...new Set(reports.map((row) => row.Report))];
  return names.map((name) => ({
    name,
    label: labelOf(name),
    ...reportDetails.find((row) => row.name === name),
  }));
}

// Reports of the signed-in user. View opens one in a new tab.
export function ReportList({ reports, labelOf, busy, onOpen }) {
  return (
    <div className="report-list">
      <RecordTable
        rows={listedReports(reports, labelOf)}
        columns={columns}
        noun="reports"
        busy={busy}
        action={({ name, label }) => (
          <button
            type="button"
            aria-label={"View " + label + " in a new tab"}
            onClick={() => onOpen(name)}
          >
            View
          </button>
        )}
      />
    </div>
  );
}
