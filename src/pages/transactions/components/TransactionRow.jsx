import React from "react";
import { MoreHorizontal } from "lucide-react";
import { day, kinds } from "../../../staticData/data.js";
import { status } from "../../../components/Status.jsx";
import { money, typeIcons } from "../transactionConfig.js";

export function TransactionRow({ row, showParties, editable, onOpen }) {
  const kind = kinds.indexOf(row.type);
  const Icon = typeIcons[kind];
  return (
    <tr onClick={() => onOpen(row)}>
      <td>
        <button className="rowlink">
          <span className={"symbol s" + kind}>
            <Icon />
          </span>
          {row.type}
        </button>
        {row.accounts && <small>{row.accounts}</small>}
        {showParties && (
          <small>
            {[row.company, row.beneficiary].filter(Boolean).join(" · ")}
          </small>
        )}
      </td>
      <td>{row.id}</td>
      <td>{row.date ? day(row.date) : "—"}</td>
      <td>
        <b>{money(row)}</b>
      </td>
      <td>{status(row.status)}</td>
      <td>
        {/* A click on the button reaches the row, which opens the form. */}
        {editable ? (
          <button type="button" aria-label={"Edit " + row.id}>
            Edit
          </button>
        ) : (
          <MoreHorizontal />
        )}
      </td>
    </tr>
  );
}
