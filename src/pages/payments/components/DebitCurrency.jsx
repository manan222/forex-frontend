import React from "react";
import { currencyCodes } from "../../../commonFunctions/currencies.js";
import { Field } from "../../../components/Field.jsx";

// The currency the client pays in, asked of the authoriser when the server's
// copy of the payment does not tell. Offers the accounts the company has.
export function DebitCurrency({ payment, data, onChange }) {
  const company = data.Companies.find((row) => row.Name === payment.company);
  const accounts = (company?.Currencies || []).map((row) => row.currency);
  return (
    <div className="internal">
      <div className="fields">
        <Field
          label="Customer debit currency"
          options={accounts.length ? accounts : currencyCodes(data)}
          value={payment.target}
          onChange={onChange}
        />
      </div>
      <small>
        The server does not store this currency. Check the customer&apos;s
        instruction and choose it before you authorise.
      </small>
    </div>
  );
}
