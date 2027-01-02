import React from "react";
import { day, fmt, kinds } from "../../../staticData/data.js";
import { status } from "../../../components/Status.jsx";
import { typeIcons } from "../../transactions/transactionConfig.js";

export const deskColumns = [
  "Trans type",
  "Doc no.",
  "Date",
  "Currency",
  "Amount",
  "Rate",
  "UGX amount",
  "Account",
  "Status",
  "Action",
];
// The same columns in the exported file.
export const deskExport = [
  "type",
  "id",
  "date",
  "currency",
  "amount",
  "rate",
  "settlement",
  "bank",
  "localBank",
  "status",
];

const settlementOf = (row) =>
  row.settlement || Number(row.amount) * Number(row.rate);

// One ticket in the listing. A click anywhere on it opens the ticket: a draft in
// the form, a posted or cancelled one in the details card.
export function DeskRow({ row, editable, onOpen }) {
  const accounts = [...new Set([row.bank, row.localBank].filter(Boolean))];
  const kind = kinds.indexOf(row.type);
  const Icon = typeIcons[kind];
  return (
    <tr onClick={() => onOpen(row)}>
      <td>
        <button type="button" className="rowlink">
          <span className={"symbol s" + kind}>
            <Icon />
          </span>
          {row.type}
        </button>
      </td>
      <td>{row.id}</td>
      <td>{row.date ? day(row.date) : "—"}</td>
      <td>{row.currency}</td>
      <td>
        <b>{fmt(row.amount || 0)}</b>
      </td>
      <td>
        {Number(row.rate).toLocaleString("en-US", { maximumFractionDigits: 6 })}
      </td>
      <td>{fmt(settlementOf(row) || 0)}</td>
      <td>{accounts.join(" / ") || "—"}</td>
      <td>{status(row.status)}</td>
      <td>
        {/* A click on the button reaches the row. */}
        <button
          type="button"
          aria-label={(editable ? "Edit " : "View ") + row.id}
        >
          {editable ? "Edit" : "View"}
        </button>
      </td>
    </tr>
  );
}
