import React from "react";
import { Download, Plus, ReceiptText } from "lucide-react";
import { csv } from "../../../documents/csv.js";
import { journalHeader, journalRow } from "../buildReport.js";
import { BookSwitch } from "./BookSwitch.jsx";
import { ExampleIntro } from "./ExampleIntro.jsx";
import { LedgerIntegrity } from "./LedgerIntegrity.jsx";
import { PostingRules } from "./PostingRules.jsx";
import { ReportCards } from "./ReportCards.jsx";

// Overview of the reports. `onVoucher` is null when vouchers cannot be posted.
export function ReportsHome({
  book,
  data,
  lines,
  canPrint,
  labelOf,
  reports,
  onBook,
  onOpen,
  onVoucher,
}) {
  const exportJournal = () =>
    csv(book ? "Example journal" : "Full journal", [
      journalHeader,
      ...lines.map(journalRow),
    ]);
  return (
    <>
      <header className="heading">
        <div>
          <h1>Accounts reports</h1>
          <small>
            Journal, account balances and outstanding payments in USD
          </small>
        </div>
        {canPrint && (
          <button className="outline" onClick={exportJournal}>
            <Download />
            Export full journal CSV
          </button>
        )}
      </header>
      <BookSwitch book={book} lines={lines} onChange={onBook} />
      <ExampleIntro book={book} onOpen={onOpen} />
      <ReportCards reports={reports} labelOf={labelOf} onOpen={onOpen} />
      <LedgerIntegrity lines={lines} data={data} />
      {onVoucher && (
        <section className="voucher">
          <h2>
            <ReceiptText />
            Double-entry voucher
          </h2>
          <button className="primary" onClick={onVoucher}>
            <Plus />
            New voucher
          </button>
        </section>
      )}
      <PostingRules />
    </>
  );
}
