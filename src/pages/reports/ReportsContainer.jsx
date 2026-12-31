import React, { useMemo } from "react";
import { useApp } from "../../app/AppContext.js";
import { reportLabel } from "../../commonFunctions/access.js";
import {
  journal,
  unvaluedOpenings,
  unvaluedRows,
} from "../../commonFunctions/ledger.js";
import { saveJournal } from "../../services/deltaApi.js";
import { journalLinesFrom } from "../../services/mappers.js";
import { CardSkeleton } from "../../components/Loaders.jsx";
import { useHidden } from "../../components/useListed.js";
import { ReportMissing } from "./components/ReportMissing.jsx";
import { ReportPage } from "./components/ReportPage.jsx";
import { ReportsHome } from "./components/ReportsHome.jsx";
import { VoucherForm } from "./components/VoucherForm.jsx";
import { MissingRates } from "./components/MissingRates.jsx";
import { ReceivablesReport } from "./receivables/ReceivablesReport.jsx";
import {
  REPORT,
  REPORTS_PATH,
  hasReport,
  reportAddress,
  reportDetails,
  reportFromAddress,
} from "./reportTypes.js";
import { nextVoucherId } from "./voucher.js";

// Named on the reports and their downloads as the source of the figures.
const bookName = "Workspace";

export function ReportsContainer() {
  const app = useApp();
  const { api, data, user, can, load, catalogs, modal, show, close, lists } =
    app;
  // A REPORT name, or null for the overview.
  const report = reportFromAddress(app.path);
  // View opens the report in a new tab and leaves the overview where it is.
  const open = (name) =>
    window.open(reportAddress(name), "_blank", "noopener,noreferrer");
  const back = () => app.swap(REPORTS_PATH);

  const lines = useMemo(() => journal(data), [data]);
  const missingRates = (
    <MissingRates names={[...unvaluedOpenings(data), ...unvaluedRows(data)]} />
  );
  const assigned = api ? (app.userReportsOk ? lists.userReports : []) : null;
  const labelOf = (name) => reportLabel(data, user, name, undefined, assigned);
  // A demo session has no list of its own: its roles grant the reports.
  const demoReports = () =>
    reportDetails
      .filter(({ name }) => labelOf(name))
      .map(({ name }) => ({
        Report: name,
        Display: labelOf(name),
        Application: (data["Registered forms"] || []).find(
          (row) => row.Type === "Report" && row.Name === name,
        )?.Application,
      }));
  // An empty report must not be downloaded.
  const hidden = useHidden();
  const reportLines = hidden ? [] : lines;
  const canPrint = can("Reports", "Print") && !hidden;

  async function newVoucher() {
    const ready = await load(
      async () => {
        await catalogs.voucher();
        return true;
      },
      { title: "Double-entry voucher" },
    );
    if (ready) show({ voucher: true });
  }
  async function postVoucher(voucher) {
    const id = nextVoucherId(data);
    const record = {
      ...voucher,
      id,
      usdRate: +voucher.rate,
      type: "Voucher",
      status: "Posted",
    };
    const saved = api
      ? await saveJournal(
          { ...record, lines: journalLinesFrom(record, data) },
          data,
          app.userId,
        )
      : record;
    app.update(
      (current) => ({
        vouchers: [
          ...(current.vouchers || []),
          { ...record, journalId: saved.apiId },
        ],
        journals: [saved, ...(current.journals || [])],
      }),
      (saved.id || id) + " · Posted",
    );
  }

  // A new tab waits for GetUserReports before it decides the report is missing.
  const waiting = api && !app.userReportsOk && app.loading;
  if (report && waiting)
    return (
      <div className="reports">
        <CardSkeleton />
      </div>
    );
  const title = report && labelOf(report);
  if (report && !(title && hasReport(report)))
    return <ReportMissing title={title} back={back} />;
  if (title && report === REPORT.receivables)
    return (
      <>
        {missingRates}
        <ReceivablesReport
          title={title}
          companies={data.Companies}
          lines={reportLines}
          bookName={bookName}
          canPrint={canPrint}
          back={back}
        />
      </>
    );
  if (title)
    return (
      <div className="reports">
        {missingRates}
        <ReportPage
          key={report}
          name={report}
          title={title}
          data={data}
          lines={reportLines}
          journals={!hidden ? data.journals || [] : []}
          bookName={bookName}
          canPrint={canPrint}
          busy={app.loading}
          back={back}
        />
      </div>
    );
  const canPost = can("Reports", "Create") && can("Reports", "Post");
  return (
    <div className="reports">
      {missingRates}
      <ReportsHome
        lines={lines}
        canPrint={canPrint}
        reports={assigned || demoReports()}
        busy={waiting}
        loading={app.loading}
        onOpen={open}
        onVoucher={canPost ? newVoucher : null}
      />
      {modal?.voucher && (
        <VoucherForm data={data} post={postVoucher} close={close} />
      )}
    </div>
  );
}
