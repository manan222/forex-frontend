import React from "react";
import { day, kinds } from "../../../staticData/data.js";
import { status } from "../../../components/Status.jsx";
import { money, typeIcons } from "../transactionConfig.js";

export const entryColumns = [
  "Type",
  "Doc. #",
  "Description",
  "Date",
  "Amount",
  "Status",
  "Action",
];

export const entryExport = [
  "type",
  "transNum",
  "note",
  "date",
  "currency",
  "amount",
  "status",
];

// One expense or loan receipt in the listing. Drafts show Edit; posted and
// cancelled records show View.
export function EntryRow({ row, editable, onOpen }) {
  const kind = kinds.indexOf(row.type);
  const Icon = typeIcons[kind];
  const doc = row.transNum || "—";
  return (
    <tr onClick={() => onOpen(row)}>
      <td>
        <button className="rowlink">
          <span className={"symbol s" + kind}>
            <Icon />
          </span>
          {row.type}
        </button>
      </td>
      <td>{doc}</td>
      <td>{row.note || "—"}</td>
      <td>{row.date ? day(row.date) : "—"}</td>
      <td>
        <b>{money(row)}</b>
      </td>
      <td>{status(row.status)}</td>
      <td>
        <button
          type="button"
          aria-label={(editable ? "Edit " : "View ") + doc}
        >
          {editable ? "Edit" : "View"}
        </button>
      </td>
    </tr>
  );
}
