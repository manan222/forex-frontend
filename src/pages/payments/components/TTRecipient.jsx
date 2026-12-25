import React from "react";
import { Plus } from "lucide-react";

// Section 2 of TT entry: the client's saved beneficiary and an invoice number.
export function TTRecipient({
  payment: r,
  field,
  country,
  beneficiaries,
  beneficiary: b,
  onAdd,
}) {
  const ready = !!r.company && !!country;
  return (
    <>
      <h3 className="tt-heading">Beneficiary details</h3>
      <div className="fields tt-recipient">
        <div className="beneficiary-choice">
          {field("beneficiary", "Beneficiary", {
            options: beneficiaries.map((x) => x.Name),
            disabled: !ready || !beneficiaries.length,
          })}
          {onAdd && (
            <button
              type="button"
              className="link"
              disabled={!ready}
              onClick={onAdd}
            >
              <Plus />
              Add beneficiary
            </button>
          )}
        </div>
        {field("invoice", "Invoice reference (optional)", {
          optional: true,
          maxLength: 64,
          placeholder: "Enter invoice number",
        })}
        {b && (
          <div className="hint full">
            {b.Bank} · {b.SWIFT} · {b.City}, {b.Country} · Account ending{" "}
            {String(b["Account number"] || b.IBAN || "").slice(-4)}
          </div>
        )}
        {ready && !beneficiaries.length && (
          <small className="full">
            No {r.currency} beneficiary saved for this company in {country[0]}.
          </small>
        )}
      </div>
    </>
  );
}
