import React from "react";
import { LockKeyhole } from "lucide-react";
import { centsText } from "../ttForm.js";

// USD value of the client debit, entered at first authorisation. Staff only.
export function InternalValuation({ payment: r, price, field }) {
  if (r.target === "USD") return null; // Already in USD.
  return (
    <div className="internal">
      <h3>
        <LockKeyhole />
        Internal USD valuation
      </h3>
      <div className="fields">
        {field("internalRate", r.target + " per USD", {
          type: "number",
          min: 0.00000001,
          step: "any",
          inputMode: "decimal",
        })}
        <div>
          <small>Client debit · USD equivalent</small>
          <strong>
            {r.amount && r.rate && price.internal
              ? centsText(price.usdTotal)
              : "—"}
          </strong>
        </div>
      </div>
      <small>Only shown to staff. Excluded from customer copies.</small>
    </div>
  );
}
