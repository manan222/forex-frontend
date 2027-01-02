import React from "react";
import { LockKeyhole } from "lucide-react";
import { day } from "../../../staticData/data.js";
import { baseOf, remitterBankOf } from "../../../commonFunctions/tt.js";
import { centsText } from "../ttForm.js";

// Second authorisation: the rate and charge of the bank that pays. The account
// itself is the remitter chosen at entry and kept in FundingBank, so it is not
// chosen again here, only shown.
export function BankFunding({ payment: r, data, price, fund, field }) {
  const remitter = remitterBankOf(data, r, r.date);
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
      {!remitter && (
        <p role="alert">
          The remitter on this payment is no longer an active {baseOf(data)} TT
          account, so it cannot be funded. Check it in Banks.
        </p>
      )}
      <div className="fields">
        <label>
          Funding bank · remitter
          <input readOnly value={r.bank || r.sender || "—"} />
        </label>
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
