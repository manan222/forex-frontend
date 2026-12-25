import React from "react";
import { Check } from "lucide-react";

// The chosen bank. `source` says where its details came from. A directory match
// is not a check that the account exists.
export function BankDetails({ source, field, onChangeBank }) {
  return (
    <>
      <div className="bank-selection">
        <Check />
        {source}
        <button type="button" onClick={onChangeBank}>
          Change bank
        </button>
      </div>
      <div className="fields">
        {field("Bank", "Bank name")}
        {field("SWIFT", "SWIFT / BIC", { readOnly: true })}
        {field("Country", "Country", { readOnly: true })}
        {field("Country code", "Country code", { readOnly: true })}
        {field("City", "City")}
        {field("Branch", "Branch")}
        <div className="full">
          {field("Bank address", "Bank address (optional)", {
            optional: true,
            placeholder: "Address unavailable · Enter the bank address if known",
          })}
        </div>
      </div>
    </>
  );
}
