import React from "react";
import { Download, Plus } from "lucide-react";
import { csv } from "../../../documents/csv.js";
import { journalHeader, journalRow } from "../buildReport.js";
import { LedgerIntegrity } from "./LedgerIntegrity.jsx";
import { PostingRules } from "./PostingRules.jsx";
import { ReportList } from "./ReportList.jsx";

// Overview of the reports. `onVoucher` is null when vouchers cannot be posted.
// `busy` is true while the reports of the user are still being read, `loading`
// while the ledger is. Its totals and checks would be wrong until then.
export function ReportsHome({
  data,
  lines,
  canPrint,
  labelOf,
  reports,
  busy,
  loading,
  onOpen,
  onVoucher,
}) {
  const exportJournal = () =>
    csv("Full journal", [journalHeader, ...lines.map(journalRow)]);
  return (
    <>
      <header className="heading">
        <div>
          <h1>Accounts reports</h1>
          <small>
            Journal, account balances and outstanding payments in USD
          </small>
        </div>
        <div className="flex">
          {canPrint && (
            <button
              className="outline"
              disabled={busy || loading}
              onClick={exportJournal}
            >
              <Download />
              Export journal
            </button>
          )}
          {onVoucher && (
            <button className="primary" disabled={loading} onClick={onVoucher}>
              <Plus />
              New voucher
            </button>
          )}
        </div>
      </header>
      <ReportList
        reports={reports}
        labelOf={labelOf}
        busy={busy}
        onOpen={onOpen}
      />
      {!busy && !loading && <LedgerIntegrity lines={lines} data={data} />}
      <PostingRules />
    </>
  );
}
