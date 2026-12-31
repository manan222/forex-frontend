import React from "react";
import { MoreHorizontal } from "lucide-react";
import { day, kinds } from "../../../staticData/data.js";
import { status } from "../../../components/Status.jsx";
import { isBreakdown } from "../tradeRules.js";
import { money, typeIcons } from "../transactionConfig.js";

// `editable` is undefined on pages without Edit and View buttons.
export function TransactionRow({ row, showParties, editable, onOpen }) {
  const kind = kinds.indexOf(row.type);
  const Icon = typeIcons[kind];
  // These have a document number on the server. The id made here is not shown.
  const numbered =
    isBreakdown(row.type) ||
    ((row.type === "Transfer" || row.type === "Bank transfer") && row.apiId);
  const reference = numbered ? row.transNum || "—" : row.id;
  return (
    <tr onClick={() => onOpen(row)}>
      <td>
        <button className="rowlink">
          <span className={"symbol s" + kind}>
            <Icon />
          </span>
          {row.type === "Transfer"
            ? "Journal Voucher"
            : row.transferType === "BR"
              ? "Inter-Branch"
              : row.type === "Bank transfer"
                ? "Bank Transfer"
                : row.type}
        </button>
        {row.accounts && <small>{row.accounts}</small>}
        {showParties && (
          <small>
            {[row.company, row.beneficiary].filter(Boolean).join(" · ")}
          </small>
        )}
      </td>
      <td>{reference}</td>
      <td>{row.date ? day(row.date) : "—"}</td>
      <td>
        <b>{money(row)}</b>
      </td>
      <td>{status(row.status)}</td>
      <td>
        {/* A click on the button reaches the row, which opens the record. */}
        {editable === undefined ? (
          <MoreHorizontal />
        ) : (
          <button
            type="button"
            aria-label={(editable ? "Edit " : "View ") + (row.transNum || row.id)}
          >
            {editable ? "Edit" : "View"}
          </button>
        )}
      </td>
    </tr>
  );
}
