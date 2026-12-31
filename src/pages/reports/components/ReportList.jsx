import React from "react";
import { RecordTable, column } from "../../../components/RecordTable.jsx";
import { reportDetails } from "../reportTypes.js";

const columns = [
  column("label", "Report"),
  column("application", "Application"),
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

const noApplication = "Other";

// `reports` are the rows of the user: { Report, Display, Application }.
function listedReports(reports) {
  // Two roles can grant the same report in one application.
  const rows = new Map();
  for (const { Report: name, Display, Application } of reports) {
    const application = Application || noApplication;
    const id = application + "|" + name;
    if (!rows.has(id))
      rows.set(id, {
        ...reportDetails.find((row) => row.name === name),
        id,
        name,
        label: Display?.trim() || name,
        application,
      });
  }
  const last = (row) => row.application === noApplication;
  return [...rows.values()].sort(
    (a, b) => last(a) - last(b) || a.application.localeCompare(b.application),
  );
}

// Reports of the signed-in user, by application. View opens one in a new tab.
export function ReportList({ reports, busy, onOpen }) {
  return (
    <div className="report-list">
      <RecordTable
        rows={listedReports(reports)}
        columns={columns}
        noun="reports"
        groupBy={(row) => row.application}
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
