import React from "react";
import { fmt } from "../../../staticData/data.js";
import { AMOUNT_DECIMALS } from "../../../commonFunctions/transfer.js";

// Debit and credit totals in the base currency, held as thousandths.
export function UsdTotals({ debit, credit, currency = "USD" }) {
  return (
    <div className="transfer-summary" aria-live="polite">
      <div>
        <small>Debit · {currency}</small>
        <b>{fmt(debit / 1000, AMOUNT_DECIMALS)}</b>
      </div>
      <div>
        <small>Credit · {currency}</small>
        <b>{fmt(credit / 1000, AMOUNT_DECIMALS)}</b>
      </div>
      <div>
        <small>Difference · {currency}</small>
        <b className={debit !== credit ? "negative" : "green"}>
          {fmt(Math.abs(debit - credit) / 1000, AMOUNT_DECIMALS)}
        </b>
      </div>
    </div>
  );
}
