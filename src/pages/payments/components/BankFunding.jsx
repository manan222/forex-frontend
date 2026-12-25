import React from "react";
import { LockKeyhole } from "lucide-react";
import { day } from "../../../staticData/data.js";
import { activeBanks } from "../../../commonFunctions/tt.js";
import { centsText } from "../ttForm.js";

// Second authorisation: which USD bank pays, at what rate and charge.
export function BankFunding({ payment: r, data, price, fund, field }) {
  const banks = activeBanks(data);
  return (
    <div className="internal">
      <h3>
        <LockKeyhole />
        Bank funding · USD only
      </h3>
      <small>
        First authorised by {r.firstBy || "—"}
        {r.firstOn && " · " + day(r.firstOn)} · Client debit{" "}
        {centsText(price.usdTotal)}
      </small>
      {!banks.length && (
        <p role="alert">
          Create an active USD bank with TT use in Banks before authorising
          funding.
        </p>
      )}
      <div className="fields">
        {field("bank", "Funding bank", { options: banks.map((b) => b.Name) })}
        {r.currency !== "USD" ? (
          field("bankRate", "Bank rate · " + r.currency + " per USD", {
            type: "number",
            min: 0.00000001,
            step: "any",
            inputMode: "decimal",
          })
        ) : (
          <label>
            Bank rate · USD per USD
            <input readOnly value="1" />
          </label>
        )}
        {field("bankFee", "Bank SWIFT charges · USD", {
          type: "amount",
          min: 0,
        })}
        <div>
          <small>Bank principal</small>
          <strong>{centsText(fund.principal)}</strong>
        </div>
      </div>
      <div className="summary">
        Credit to {r.bank || "funding bank"}
        <strong>
          {r.bankFee != null && r.bankFee !== "" ? centsText(fund.total) : "—"}
        </strong>
      </div>
    </div>
  );
}
