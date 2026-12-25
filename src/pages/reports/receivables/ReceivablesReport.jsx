import React, { useMemo, useState } from "react";
import { Download, FileDown } from "lucide-react";
import { ago, dateKey } from "../../../staticData/data.js";
import { amount, bands, statements } from "../../../commonFunctions/ageing.js";
import { notifySuccess, toastOnFail } from "../../../components/notify.js";
import { useBusy } from "../../../components/useBusy.js";
import { BackToReports } from "../components/BackToReports.jsx";
import { AgeBands } from "./AgeBands.jsx";
import { ClientStatement } from "./ClientStatement.jsx";
import { ReceivableFilters } from "./ReceivableFilters.jsx";
import { ReceivablesTable } from "./ReceivablesTable.jsx";
import {
  ALL_BANDS,
  bandTotal,
  debitAccounts,
  exportReceivables,
  inBand,
  matchAccounts,
  uniqueClients,
} from "./receivables.js";

const noFilters = { query: "", currency: "", country: "" };

// Client debit balances by age, with statements to download.
export function ReceivablesReport({
  title,
  companies,
  lines,
  bookName,
  canPrint,
  back,
}) {
  const [from, setFrom] = useState(ago(29)),
    [to, setTo] = useState(dateKey()),
    [band, setBand] = useState(ALL_BANDS),
    [filters, setFilters] = useState(noFilters),
    [client, setClient] = useState(null), // Statement shown in the dialog.
    [error, setError] = useState(""),
    warn = toastOnFail(setError),
    [busy, run] = useBusy();
  const invalid = !from || !to || from > to;
  const clients = useMemo(
    () => (invalid ? [] : statements(companies, lines, from, to)),
    [companies, lines, from, to, invalid],
  );
  const accounts = debitAccounts(clients);
  const matches = matchAccounts(accounts, filters);
  const rows = inBand(matches, band);
  const shortlist = uniqueClients(rows);
  const filtering = Object.values(filters).some(Boolean) || band !== ALL_BANDS;

  // One PDF, or a ZIP with one PDF per client.
  function download(list, bulk = false) {
    if (invalid || !list.length) return;
    run(async () => {
      warn("");
      try {
        const { downloadStatements } =
          await import("../../../documents/statementPDF.js");
        await downloadStatements(list, bookName, bulk);
        notifySuccess(bulk ? "Statements downloaded" : "Statement downloaded");
      } catch (err) {
        console.error(err);
        warn("Could not prepare the download. Please try again.");
      }
    });
  }
  const downloadOne = canPrint ? (one) => download([one]) : null;
  return (
    <div className="reports ar">
      <BackToReports onClick={back} />
      <header className="heading">
        <div>
          <h1>{title}</h1>
          <small>{bookName} · Client debit balances and ageing in USD</small>
        </div>
        {canPrint && (
          <div className="flex">
            <button
              className="outline"
              disabled={!rows.length}
              onClick={() => exportReceivables(rows, to)}
            >
              <Download />
              CSV
            </button>
            <button
              className="primary"
              disabled={busy || !clients.length}
              onClick={() => download(clients, true)}
            >
              <FileDown />
              {busy
                ? "Preparing…"
                : "All statements (" + clients.length + ") · ZIP"}
            </button>
          </div>
        )}
      </header>
      <div className="ar-dates">
        <label>
          Statement from
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          To / age as of
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <small>
          Statements include opening balances. Ageing uses all unpaid debits
          through the end date.
        </small>
      </div>
      {invalid ? (
        <p role="alert">
          Choose a valid start and end date in chronological order.
        </p>
      ) : (
        <>
          <AgeBands rows={matches} selected={band} onSelect={setBand} />
          <section className="ar-list">
            <header>
              <h2>
                {band === ALL_BANDS
                  ? "Client balances"
                  : bands[band] +
                    " · " +
                    amount(bandTotal(rows, band)) +
                    " USD"}{" "}
                <small>{shortlist.length} clients</small>
              </h2>
              {canPrint && (
                <button
                  className="outline"
                  disabled={busy || !shortlist.length}
                  onClick={() => download(shortlist, true)}
                >
                  <Download />
                  Shortlist ({shortlist.length})
                </button>
              )}
            </header>
            <ReceivableFilters
              accounts={accounts}
              filters={filters}
              onChange={setFilters}
              onClear={
                filtering
                  ? () => {
                      setBand(ALL_BANDS);
                      setFilters(noFilters);
                    }
                  : null
              }
            />
            <ReceivablesTable
              key={JSON.stringify([from, to, band, filters])}
              rows={rows}
              band={band}
              busy={busy}
              onOpen={setClient}
              onDownload={downloadOne}
            />
          </section>
          <p className="ar-note">
            Select a band to shortlist clients. Payments clear the oldest debit
            in the same currency first. Days 7, 14 and 30 start the next band.
            Each PDF covers every currency for that client. The full ZIP
            includes settled and credit accounts.
          </p>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {client && (
        <ClientStatement
          client={client}
          from={from}
          to={to}
          error={error}
          busy={busy}
          onDownload={downloadOne}
          close={() => setClient(null)}
        />
      )}
    </div>
  );
}
