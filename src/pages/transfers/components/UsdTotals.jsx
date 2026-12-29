import React from "react";
import { fmt } from "../../../staticData/data.js";

// Debit and credit totals in the base currency, held as USD cents.
export function UsdTotals({ debit, credit, currency = "USD" }) {
  return (
    <div className="transfer-summary" aria-live="polite">
      <div>
        <small>Debit · {currency}</small>
        <b>{fmt(debit / 100)}</b>
      </div>
      <div>
        <small>Credit · {currency}</small>
        <b>{fmt(credit / 100)}</b>
      </div>
      <div>
        <small>Difference · {currency}</small>
        <b className={debit !== credit ? "negative" : "green"}>
          {fmt(Math.abs(debit - credit) / 100)}
        </b>
      </div>
    </div>
  );
}
