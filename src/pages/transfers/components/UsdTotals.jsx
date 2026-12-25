import React from "react";
import { fmt } from "../../../staticData/data.js";

// Debit and credit totals in USD cents. They must match before posting.
export function UsdTotals({ debit, credit }) {
  return (
    <div className="transfer-summary" aria-live="polite">
      <div>
        <small>Debit · USD</small>
        <b>{fmt(debit / 100)}</b>
      </div>
      <div>
        <small>Credit · USD</small>
        <b>{fmt(credit / 100)}</b>
      </div>
      <div>
        <small>Difference · USD</small>
        <b className={debit !== credit ? "negative" : "green"}>
          {fmt(Math.abs(debit - credit) / 100)}
        </b>
      </div>
    </div>
  );
}
