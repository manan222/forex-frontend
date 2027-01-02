import React from "react";
import { MoreHorizontal } from "lucide-react";
import { day, fmt, kinds } from "../../../staticData/data.js";
import { status } from "../../../components/Status.jsx";
import { price } from "../../../commonFunctions/tt.js";
import { typeIcons } from "../../transactions/transactionConfig.js";

// Amounts the client sends are in `target`, the beneficiary receives `currency`.
const sent = (row, amount) =>
  (amount ?? "") === "" ? "—" : (row.target || "") + " " + fmt(amount);

// The USD value of the payment needs an internal rate. Until one is entered the
// amount cannot be stated, so a dash stands in rather than a wrong figure.
function usdAmount(row) {
  const { usdTotal } = price(row);
  return Number.isSafeInteger(usdTotal) && usdTotal > 0
    ? "USD " + fmt(usdTotal / 100)
    : "—";
}

// One TT payment in the Payments listing. `editable` is undefined on pages
// without Edit and View buttons.
export function TTPaymentRow({ row, editable, onOpen }) {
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
        {row.beneficiary && <small>{row.beneficiary}</small>}
      </td>
      <td>{row.date ? day(row.date) : "—"}</td>
      <td>{row.transNum || "—"}</td>
      <td>{row.company || "—"}</td>
      <td>{row.target || "—"}</td>
      <td>{row.currency || "—"}</td>
      <td>{sent(row, row.fee)}</td>
      <td>
        <b>{usdAmount(row)}</b>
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
