import React, { useEffect, useMemo, useState } from "react";
import { useApp } from "../../app/AppContext.js";
import { reportLabel } from "../../commonFunctions/access.js";
import { ageingBook } from "../../commonFunctions/ageing.js";
import {
  journal,
  scenario,
  unvaluedOpenings,
  unvaluedRows,
} from "../../commonFunctions/ledger.js";
import { saveJournal } from "../../services/deltaApi.js";
import { journalLinesFrom } from "../../services/mappers.js";
import { useHidden } from "../../components/useListed.js";
import { ReportPage } from "./components/ReportPage.jsx";
import { ReportsHome } from "./components/ReportsHome.jsx";
import { VoucherForm } from "./components/VoucherForm.jsx";
import { MissingRates } from "./components/MissingRates.jsx";
import { ReceivablesReport } from "./receivables/ReceivablesReport.jsx";
import {
  REPORT,
  bookFromPath,
  books,
  reportFromPath,
  reportPath,
} from "./reportTypes.js";
import { nextVoucherId } from "./voucher.js";

const fromAddress = () => ({
  book: bookFromPath(location.pathname),
  report: reportFromPath(location.pathname),
});

export function ReportsContainer() {
  const app = useApp();
  const { api, data, user, can, load, catalogs, modal, show, close } = app;
  // `book` is the position in `books`, `report` a REPORT name or null.
  const [{ book, report }, setPage] = useState(fromAddress);
  useEffect(() => {
    const onBack = () => setPage(fromAddress());
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);
  function open(nextBook, nextReport) {
    history.replaceState(null, "", reportPath(nextBook, nextReport));
    setPage({ book: nextBook, report: nextReport });
    window.scrollTo(0, 0);
  }

  const bookData = [data, scenario, ageingBook][book];
  const lines = useMemo(() => journal(bookData), [bookData]);
  const missingRates = (
    <MissingRates
      names={[...unvaluedOpenings(bookData), ...unvaluedRows(bookData)]}
    />
  );
  const labelOf = (name) => reportLabel(data, user, name);
  // The examples are part of the app. An empty report must not be downloaded.
  const hidden = useHidden() && book === 0;
  const reportLines = hidden ? [] : lines;
  const canPrint = can("Reports", "Print") && !hidden;
  const back = () => open(book, null);

  // The form lists client accounts with their currencies.
  async function newVoucher() {
    const ready = await load(
      async () => {
        await catalogs.companies();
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

  // A link to a report the user's roles do not grant shows the overview.
  const title = report && labelOf(report);
  if (title && report === REPORT.receivables)
    return (
      <>
        {missingRates}
        <ReceivablesReport
          key={book}
          title={title}
          companies={bookData.Companies}
          lines={reportLines}
          bookName={books[book].name}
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
          key={book + report}
          name={report}
          title={title}
          data={bookData}
          lines={reportLines}
          // Server journals belong to the workspace, not to the examples.
          journals={book === 0 && !hidden ? data.journals || [] : []}
          bookName={books[book].name}
          canPrint={canPrint}
          busy={book === 0 && app.loading}
          back={back}
        />
      </div>
    );
  const canPost =
    book === 0 && can("Reports", "Create") && can("Reports", "Post");
  return (
    <div className="reports">
      {missingRates}
      <ReportsHome
        book={book}
        data={bookData}
        lines={lines}
        canPrint={canPrint}
        labelOf={labelOf}
        onBook={(next) => open(next, null)}
        onOpen={(name) => open(book, name)}
        onVoucher={canPost ? newVoucher : null}
      />
      {modal?.voucher && (
        <VoucherForm data={data} post={postVoucher} close={close} />
      )}
    </div>
  );
}
