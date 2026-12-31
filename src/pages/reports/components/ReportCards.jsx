import React from "react";
import { ArrowUpRight, FileText } from "lucide-react";
import { CardSkeleton } from "../../../components/Loaders.jsx";
import { hasReport, reportCards, reportGroups } from "../reportTypes.js";

const cardOf = (name) => reportCards.find((card) => card.name === name);

// The reports to list: `reports` is GenericList/GetUserReports in a server
// session, `labelOf` names a report in a demo session.
function listedReports(reports, labelOf) {
  const rows = reports
    ? reports.map((row) => ({
        name: row.Report,
        label: row.Display?.trim() || row.Report,
      }))
    : reportCards.map(({ name }) => ({ name, label: labelOf(name) }));
  return rows
    .filter((row) => row.label)
    .map((row) => ({ ...cardOf(row.name), ...row }));
}

function ReportCard({ report, onOpen }) {
  const { name, label, about, Icon = FileText } = report;
  const ready = hasReport(name);
  return (
    <section className={ready ? "" : "unavailable"}>
      <span className="report-icon">
        <Icon />
      </span>
      <div>
        <h3>{label}</h3>
        <p>{about || "This report is not available in the app yet."}</p>
      </div>
      {/* The button covers the whole card. */}
      {ready && (
        <button
          type="button"
          onClick={() => onOpen(name)}
          aria-label={"Open " + label + " in a new tab"}
          data-tooltip="Open in a new tab"
        >
          <ArrowUpRight />
        </button>
      )}
    </section>
  );
}

// Reports of the signed-in user, by group.
export function ReportCards({ reports, labelOf, busy, onOpen }) {
  if (busy) return <CardSkeleton count={6} />;
  const rows = listedReports(reports, labelOf);
  if (!rows.length)
    return (
      <section className="report-empty">
        <span className="report-icon">
          <FileText />
        </span>
        <h2>No reports to show</h2>
        <p>
          Reports assigned to your role appear here. If you expected some,
          reload the page or ask an administrator to check your role.
        </p>
      </section>
    );
  const groups = [...reportGroups, undefined].map((group) => [
    group || "Other reports",
    rows.filter((row) => row.group === group),
  ]);
  return groups
    .filter(([, list]) => list.length)
    .map(([title, list]) => (
      <div className="report-group" key={title}>
        <h2>
          {title} <small>{list.length}</small>
        </h2>
        <div className="report-grid">
          {list.map((report) => (
            <ReportCard key={report.name} report={report} onOpen={onOpen} />
          ))}
        </div>
      </div>
    ));
}
