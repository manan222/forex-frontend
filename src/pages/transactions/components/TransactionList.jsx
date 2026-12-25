import React, { useState } from "react";
import { ArrowRight, Download, SlidersHorizontal } from "lucide-react";
import { VIEW } from "../../../app/views.js";
import { kinds } from "../../../staticData/data.js";
import { pendingTT } from "../../../commonFunctions/tt.js";
import { csv } from "../../../documents/csv.js";
import { Pager, usePages } from "../../../components/Pager.jsx";
import { TableBusy } from "../../../components/Loaders.jsx";
import { EmptyRow } from "../../../components/Status.jsx";
import { types } from "../transactionConfig.js";
import { StatusFilter } from "./StatusFilter.jsx";
import { TransactionRow } from "./TransactionRow.jsx";

const columns = ["Transaction", "Reference", "Date", "Amount", "Status", ""];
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
// `editable(row)` marks the rows that open in an edit form.
export function TransactionList({
  rows,
  view,
  open,
  editable,
  go,
  exportable,
  busy,
}) {
  const approvals = view === VIEW.approvals,
    home = view === VIEW.dashboard;
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState(approvals ? "Pending" : ""),
    [showFilter, setShowFilter] = useState(false);
  // On Approvals, "Pending" covers both authorisation stages.
  const matchesStatus = (row) =>
    approvals && filter === "Pending"
      ? pendingTT(row)
      : !filter || row.status === filter;
  const filtered = rows.filter(
    (row) =>
      types[view].includes(kinds.indexOf(row.type)) &&
      matchesStatus(row) &&
      Object.values(row).join(" ").toLowerCase().includes(query.toLowerCase()),
  );
  const { rows: page, pager, reset } = usePages(filtered);
  return (
    <section className="records">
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
          {!approvals && (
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
            <button
              className="outline"
              onClick={() => go(VIEW.transactions)}
            >
              View all <ArrowRight />
            </button>
          )}
          {!home && exportable && (
            <button
              className="outline"
              onClick={() =>
                csv("transactions", [
                  exported,
                  ...filtered.map((row) => exported.map((key) => row[key])),
                ])
              }
            >
              <Download />
              Export
            </button>
          )}
        </div>
      </header>
      {(approvals || showFilter) && (
        <StatusFilter
          approvals={approvals}
          value={filter}
          onChange={(status) => {
            setFilter(status);
            reset();
            setShowFilter(false);
          }}
        />
      )}
      <div className={"scroll list-scroll" + (home ? " short" : "")}>
        <table>
          <thead>
            <tr>
              {columns.map((title) => (
                <th key={title}>{title}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {busy ? (
              <TableBusy columns={columns.length} />
            ) : (
              (home ? filtered.slice(0, 6) : page).map((row) => (
                <TransactionRow
                  key={row.id}
                  row={row}
                  showParties={[VIEW.payments, VIEW.approvals].includes(view)}
                  onOpen={open}
                  editable={editable?.(row)}
                />
              ))
            )}
            {!busy && !filtered.length && <EmptyRow columns={columns.length} />}
          </tbody>
        </table>
      </div>
      {!home && <Pager {...pager} label="transactions" />}
    </section>
  );
}
