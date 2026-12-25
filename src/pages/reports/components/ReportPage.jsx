import React, { useState } from "react";
import { Download, Printer } from "lucide-react";
import { dateKey, day } from "../../../staticData/data.js";
import { csv } from "../../../documents/csv.js";
import { DocumentTotals } from "../../../documents/Letterhead.jsx";
import { notifySuccess, toastOnFail } from "../../../components/notify.js";
import { Pager, usePages } from "../../../components/Pager.jsx";
import { useBusy } from "../../../components/useBusy.js";
import { buildReport, sourceLines } from "../buildReport.js";
import { money } from "../reportFormat.js";
import { REPORT } from "../reportTypes.js";
import { BackToReports } from "./BackToReports.jsx";
import { ReportFilters, hasPeriod } from "./ReportFilters.jsx";
import { ReportTable } from "./ReportTable.jsx";

const noFilters = () => ({
  from: "",
  to: dateKey(),
  account: "",
  currency: "",
  country: "",
  query: "",
  display: "Combined",
});
function periodText(report, { from, to }) {
  const end = to ? day(to) : "Latest entry";
  if (!hasPeriod(report)) return "As of " + end;
  return (from ? day(from) : "Opening") + " – " + end;
}

// One report with its filters, table and downloads. `bookName` names the book
// it reads, e.g. "Worked example".
export function ReportPage({
  name,
  title,
  data,
  lines,
  journals,
  bookName,
  canPrint,
  busy,
  back,
}) {
  const [filters, setFilters] = useState(noFilters),
    [error, setError] = useState(""),
    warn = toastOnFail(setError),
    [preparing, run] = useBusy();
  const trial = name === REPORT.trial;
  const source = sourceLines(name, lines, journals);
  const report = buildReport(name, { data, source, filters });
  const { header, rows, footer, summary, difference } = report;
  const { rows: pageRows, pager, reset } = usePages(rows);
  const period = periodText(name, filters);
  const invalid = !!filters.from && !!filters.to && filters.from > filters.to;

  const exportCsv = () =>
    csv(title, [header, ...rows, ...(footer.length ? [footer] : [])]);
  const downloadPdf = () =>
    run(async () => {
      warn("");
      try {
        const { downloadTrial } =
          await import("../../../documents/documentPDF.js");
        await downloadTrial({
          period,
          source: bookName,
          header,
          rows,
          footer,
          difference,
        });
        notifySuccess("Trial balance downloaded");
      } catch {
        warn("Could not prepare the trial balance. Please try again.");
      }
    });
  return (
    <>
      <BackToReports onClick={back} />
      <header className="heading">
        <div>
          <h1>{title}</h1>
          <small>
            {bookName} · {period}
          </small>
        </div>
        {canPrint && (
          <div className="flex">
            <button
              className="outline"
              disabled={invalid}
              onClick={exportCsv}
            >
              <Download />
              CSV
            </button>
            <button
              className={trial ? "outline" : "primary"}
              disabled={invalid}
              onClick={() => window.print()}
            >
              <Printer />
              {trial ? "Print" : "Print / PDF"}
            </button>
            {trial && (
              <button
                className="primary"
                disabled={preparing}
                onClick={downloadPdf}
              >
                <Download />
                {preparing ? "Preparing…" : "Download PDF"}
              </button>
            )}
          </div>
        )}
      </header>
      {error && <p role="alert">{error}</p>}
      {trial && (
        <DocumentTotals
          items={[
            ["Debits / USD", footer[4]],
            ["Credits / USD", footer[5]],
            [
              difference === 0
                ? "Balanced · Difference / USD"
                : "Review difference / USD",
              money(difference),
            ],
          ]}
        />
      )}
      <section className="report-sheet">
        <ReportFilters
          report={name}
          data={data}
          source={source}
          filters={filters}
          onChange={(next) => {
            setFilters(next);
            reset();
          }}
        />
        {invalid ? (
          <p role="alert">Choose an end date on or after the start date.</p>
        ) : (
          <>
            {summary && <p>{summary}</p>}
            <ReportTable
              title={title}
              source={bookName}
              period={period}
              report={report}
              pageRows={pageRows}
              trial={trial}
              busy={busy}
            />
            {!busy && !rows.length && <p>No matching entries.</p>}
            <Pager {...pager} label="report rows" />
          </>
        )}
      </section>
    </>
  );
}
