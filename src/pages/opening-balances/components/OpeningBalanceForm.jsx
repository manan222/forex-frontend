import React, { useState } from "react";
import { currencyCodes } from "../../../commonFunctions/currencies.js";
import { fieldsOf } from "../../../components/Field.jsx";
import { RecordForm } from "../../../components/RecordForm.jsx";
import { isCompanyBalance } from "../openingRules.js";
import { changeOpening, openingProblem, openingRate } from "../openingRate.js";
import { CompanyChoice } from "./CompanyChoice.jsx";

// `row` is a company balance or an account balance, see openingRules.js.
// `choices` are the companies, see CompanyChoice, or the bank accounts:
// [{ name, label }].
export function OpeningBalanceForm({ row, data, choices, save, close }) {
  const [v, set] = useState(() => ({ ...row, usdRate: openingRate(row) }));
  const field = fieldsOf(v, (key, value) => set(changeOpening(v, key, value)));
  const company = isCompanyBalance(row);
  function accountText(name) {
    const label = choices.find((choice) => choice.name === name)?.label;
    return label ? name + " · " + label : name;
  }
  // A company account has one currency, so choosing it sets the currency.
  function chooseCompany({ name, currency, customerId, accountId }) {
    const next =
      currency === v.Currency ? v : changeOpening(v, "Currency", currency);
    set({ ...next, Company: name, customerId, accountId: accountId || 0 });
  }
  return (
    <RecordForm
      title="Opening balances"
      check={() => openingProblem(v.Debit - v.Credit, v.usdRate)}
      save={() => save(v)}
      close={close}
    >
      {company ? (
        <CompanyChoice record={v} choices={choices} onChange={chooseCompany} />
      ) : (
        field("Account", "Bank", {
          // The saved account stays selectable, even when no longer listed.
          options: [
            ...new Set(
              [...choices.map(({ name }) => name), row.Account].filter(Boolean),
            ),
          ],
          formatOption: accountText,
        })
      )}
      {field("Currency", "Currency", {
        options: currencyCodes(data, company ? v.Currency : row.Currency),
        disabled: company,
      })}
      {field("usdRate", (v.Currency || "Units") + " per USD", {
        type: "number",
        readOnly: v.Currency === "USD",
      })}
      {field("Debit", "Debit", { type: "amount" })}
      {field("Credit", "Credit", { type: "amount" })}
    </RecordForm>
  );
}
