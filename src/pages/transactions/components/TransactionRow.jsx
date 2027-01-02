import React from "react";
import { FileText } from "lucide-react";
import { day, kinds } from "../../../staticData/data.js";
import { status } from "../../../components/Status.jsx";
import { isBreakdown } from "../tradeRules.js";
import { money, typeIcons } from "../transactionConfig.js";
import { RowAction } from "./RowAction.jsx";

// One transaction in a listing. `editable` rows show Edit, the others View.
export function TransactionRow({ row, showParties, editable, onOpen }) {
  const kind = kinds.indexOf(row.type);
  const Icon = typeIcons[kind] || FileText;
  // These have a document number on the server. The id made here is not shown.
  const numbered =
    row.other ||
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
        <RowAction editable={editable} name={row.transNum || row.id} />
      </td>
    </tr>
  );
}
