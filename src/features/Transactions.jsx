import { pendingTT } from "../domain/tt.js";
import React, { useState } from "react";
import {
  ArrowRight,
  MoreHorizontal,
  Download,
  SlidersHorizontal,
} from "lucide-react";
import { kinds, day } from "../demo/data.js";
import { status, Pager, usePages } from "../components/Form.jsx";
import { TableBusy } from "../components/Loaders.jsx";
import { types, typeIcons, money } from "./transactionConfig.js";

const approvalStatuses = ["Pending", "Approved", "Cancelled"];
const statusNames = [
  "Draft",
  "Pending",
  "Funding",
  "Posted",
  "Approved",
  "Cancelled",
];

export function Transactions({ rows, view, open, go, exportable, busy }) {
  const approvals = view === 6;
  let [q, search] = useState(""),
    [filter, set] = useState(approvals ? "Pending" : ""),
    [show, toggle] = useState(false);
  const home = view === 0;
  const source = rows;
  let filtered = source.filter(
    (r) =>
      types[view].includes(kinds.indexOf(r.type)) &&
      (approvals && filter === "Pending"
        ? pendingTT(r)
        : !filter || r.status === filter) &&
      Object.values(r).join(" ").toLowerCase().includes(q.toLowerCase()),
  );
  const { rows: visible, pager, reset } = usePages(filtered);
  function download() {
    let keys = [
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
    let a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          [keys, ...filtered.map((r) => keys.map((k) => r[k]))]
            .map((row) => row.join(","))
            .join("\n"),
        ],
        { type: "text/csv" },
      ),
    );
    a.download = "delta-transactions.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 500);
  }
  return (
    <section className="records">
      <header>
        {home ? (
          <h2>Recent transactions</h2>
        ) : (
          <input
            type="search"
            placeholder="Search transactions…"
            value={q}
            onChange={(e) => {
              search(e.target.value);
              reset();
            }}
          />
        )}
        <div className="flex">
          {!approvals && (
            <button className="outline" onClick={() => toggle(!show)}>
              <SlidersHorizontal />
              {filter || "Filter"}
            </button>
          )}
          {home ? (
            <button className="outline" onClick={() => go(1)}>
              View all <ArrowRight />
            </button>
          ) : (
            exportable && (
              <button className="outline" onClick={download}>
                <Download />
                Export
              </button>
            )
          )}
        </div>
      </header>
      {(approvals || show) && (
        <div
          className="filters"
          role="group"
          aria-label={approvals ? "Approval status" : "Transaction status"}
        >
          {(approvals ? approvalStatuses : ["", ...statusNames]).map((s) => (
            <button
              key={s}
              aria-pressed={s === filter}
              className={s === filter ? "selected" : ""}
              onClick={() => {
                set(s);
                reset();
                toggle(false);
              }}
            >
              {approvals && s === "Cancelled"
                ? "Canceled"
                : s || "All statuses"}
            </button>
          ))}
        </div>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {["Transaction", "Reference", "Date", "Amount", "Status", ""].map(
                (t) => (
                  <th key={t}>{t}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {busy ? (
              <TableBusy columns={6} />
            ) : (
            (home ? filtered.slice(0, 6) : visible).map((r) => {
              let i = kinds.indexOf(r.type),
                Icon = typeIcons[i];
              return (
                <tr key={r.id} onClick={() => open(r)}>
                  <td>
                    <button className="rowlink">
                      <span className={"symbol s" + i}>
                        <Icon />
                      </span>
                      {r.type}
                    </button>
                    {r.accounts && <small>{r.accounts}</small>}
                    {(view === 3 || view === 6) && (
                      <small>
                        {r.company} · {r.beneficiary}
                      </small>
                    )}
                  </td>
                  <td>{r.id}</td>
                  <td>{day(r.date)}</td>
                  <td>
                    <b>{money(r)}</b>
                  </td>
                  <td>{status(r.status)}</td>
                  <td>
                    <MoreHorizontal />
                  </td>
                </tr>
              );
            })
            )}
          </tbody>
        </table>
      </div>
      {!busy && !filtered.length && <p>No matching transactions</p>}
      {!home && <Pager {...pager} label="transactions" />}
    </section>
  );
}
