import React, { useState } from "react";
import { ArrowRight, Download, SlidersHorizontal } from "lucide-react";
import { VIEW } from "../../../app/views.js";
import { kinds } from "../../../staticData/data.js";
import { pendingTT } from "../../../commonFunctions/tt.js";
import { csv } from "../../../documents/csv.js";
import { Pager, usePages } from "../../../components/Pager.jsx";
import { TableBusy } from "../../../components/Loaders.jsx";
import { EmptyRow } from "../../../components/Status.jsx";
import { useListed } from "../../../components/useListed.js";
import { types } from "../transactionConfig.js";
import {
  StatusFilter,
  approvalStatuses,
  transactionStatuses,
} from "./StatusFilter.jsx";
import { EntryRow } from "./EntryRow.jsx";
import { TransactionRow } from "./TransactionRow.jsx";

const columns = ["Transaction", "Reference", "Date", "Amount", "Status", "Action"];
const exported = [
  "id",
  "type",
  "date",
  "currency",
  "amount",
  "target",
  "rate",
  "fee",
  "status",
];

// Transactions of the types a page lists, with search, status filter, export
// and paging. The dashboard shows only the six most recent.
// `editable(row)` marks the rows that show Edit; the others show View. A page can bring its
// own table with `headings`, `Row` and `fields`, the exported values. `local`
// marks rows kept only in this browser, which also show without internet.
// With `statuses` the status tabs are always visible, and `onStatus` lets the
// page read the chosen status from the server.
export function TransactionList({
  rows,
  view,
  open,
  editable,
  go,
  exportable,
  busy,
  local = false,
  headings = columns,
  Row = TransactionRow,
  fields = exported,
  statuses,
  onStatus,
  match,
  toolbar,
  exportPdf,
  variant = "",
}) {
  const approvals = view === VIEW.approvals,
    home = view === VIEW.dashboard;
  const tabs = approvals ? approvalStatuses : statuses;
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState(approvals ? "Pending" : ""),
    [showFilter, setShowFilter] = useState(false);
  // On Approvals, "Pending" covers both authorisation stages.
  const matchesStatus = (row) =>
    approvals && filter === "Pending"
      ? pendingTT(row)
      : !filter || row.status === filter;
  const listed = useListed(rows);
  const filtered = (local ? rows : listed).filter(
    (row) =>
      (row.other || types[view].includes(kinds.indexOf(row.type))) &&
      matchesStatus(row) &&
      (!match || match(row)) &&
      Object.values(row).join(" ").toLowerCase().includes(query.toLowerCase()),
  );
  const { rows: page, pager, reset } = usePages(filtered);
  return (
    <section
      className={
        "records" +
        (Row === TransactionRow || Row === EntryRow ? " brief" : "") +
        (Row === EntryRow ? " entries" : "") +
        (variant ? " " + variant : "")
      }
    >
      <header>
        {home ? (
          <h2>Recent transactions</h2>
        ) : (
          <input
            type="search"
            aria-label="Search transactions"
            placeholder="Search transactions…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              reset();
            }}
          />
        )}
        <div className="flex">
          {!tabs && (
            <button
              className="outline"
              aria-expanded={showFilter}
              onClick={() => setShowFilter(!showFilter)}
            >
              <SlidersHorizontal />
              {filter || "Filter"}
            </button>
          )}
          {home && (
            <button className="outline" onClick={() => go(VIEW.transactions)}>
              View all <ArrowRight />
            </button>
          )}
          {!home && exportable && (
            <button
              className="outline"
              onClick={() =>
                csv("transactions", [
                  fields,
                  ...filtered.map((row) => fields.map((key) => row[key])),
                ])
              }
            >
              <Download />
              Export
            </button>
          )}
          {!home && exportable && exportPdf && (
            <button
              className="outline"
              onClick={() => exportPdf(filtered)}
            >
              <Download />
              Export PDF
            </button>
          )}
        </div>
      </header>
      {toolbar}
      {(tabs || showFilter) && (
        <StatusFilter
          label={approvals ? "Approval status" : "Transaction status"}
          statuses={tabs || transactionStatuses}
          value={filter}
          onChange={(status) => {
            setFilter(status);
            reset();
            setShowFilter(false);
            onStatus?.(status);
          }}
        />
      )}
      <div className={"scroll list-scroll" + (home ? " short" : "")}>
        <table>
          <thead>
            <tr>
              {headings.map((title) => (
                <th key={title}>{title}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {busy ? (
              <TableBusy columns={headings.length} />
            ) : (
              (home ? filtered.slice(0, 6) : page).map((row) => (
                <Row
                  key={row.type + row.id}
                  row={row}
                  showParties={[VIEW.payments, VIEW.approvals].includes(view)}
                  onOpen={open}
                  editable={editable?.(row)}
                />
              ))
            )}
            {!busy && !filtered.length && (
              <EmptyRow columns={headings.length} />
            )}
          </tbody>
        </table>
      </div>
      {!home && <Pager {...pager} label="transactions" />}
    </section>
  );
}
