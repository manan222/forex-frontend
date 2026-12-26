import React from "react";
import { day, fmt } from "../../../staticData/data.js";
import { status } from "../../../components/Status.jsx";
import { isSell } from "../deskRules.js";

export const deskColumns = [
  "Doc no.",
  "Date",
  "Trans type",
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
  "id",
  "date",
  "type",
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

// One ticket in the listing. A click anywhere on it opens the ticket.
export function DeskRow({ row, editable, onOpen }) {
  const accounts = [...new Set([row.bank, row.localBank].filter(Boolean))];
  return (
    <tr onClick={() => onOpen(row)}>
      <td>{row.id}</td>
      <td>{row.date ? day(row.date) : "—"}</td>
      <td>{isSell(row) ? "Sell" : "Buy"}</td>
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
